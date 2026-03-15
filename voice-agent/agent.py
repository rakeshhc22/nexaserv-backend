import asyncio
import logging
import os
import json
import re
import httpx
from dotenv import load_dotenv
from livekit.agents import AutoSubscribe, JobContext, WorkerOptions, cli
from livekit.agents.voice import Agent, AgentSession
from livekit.plugins import silero, deepgram
from livekit.plugins.openai import stt as openai_stt

# ── Env ───────────────────────────────────────────────────────────────────────
load_dotenv()
parent_env = os.path.join(os.path.dirname(__file__), '..', '.env')
if os.path.exists(parent_env):
    load_dotenv(parent_env, override=False)

GROQ_API_KEY = os.getenv("GROQ_API_KEY")
GROQ_MODEL          = "llama-3.3-70b-versatile"
GROQ_FALLBACK_MODEL = "llama3-8b-8192"
GROQ_URL            = "https://api.groq.com/openai/v1/chat/completions"

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# ── Constants ─────────────────────────────────────────────────────────────────
STEPS = [
    "businessName", "industry", "description",
    "phone", "email", "website",
    "services", "workingHours"
]

FIELD_MAP = {
    "businessName": "name",
    "industry":     "customCategory",
    "description":  "description",
    "phone":        "phone",
    "email":        "email",
    "website":      "website",
}

STEP_QUESTIONS = {
    "businessName": "What's your business name?",
    "industry":     "What industry is your business in? For example, beauty, food, fitness, or healthcare.",
    "description":  "Can you briefly describe what your business does? Just a sentence or two.",
    "phone":        "What's your business phone number? Say skip if you don't have one.",
    "email":        "What's your business email address? Say skip if you'd like to add it later.",
    "website":      "Do you have a business website? Say skip if not.",
    "services":     "What services do you offer? Tell me the name, duration, and price. For example, haircut, 30 minutes, 500 rupees.",
    "workingHours": "What are your working hours? For example, Monday to Saturday, 9am to 6pm.",
    "done":         "Your business is all set up. You can now launch your dashboard!",
}

SKIPPABLE  = {"phone", "email", "website"}
SKIP_WORDS = {"skip", "no", "none", "nope", "not now", "later", "dont have",
              "don't have", "no website", "no email", "no phone"}
SKIP_VALUES = {"", "none", "skip", "n/a", "could not extract", "not provided",
               "unknown", "not given", "not available", "unclear"}

CLARIFY_FALLBACKS = {
    "businessName": "I didn't catch that. Could you tell me your business name clearly?",
    "industry":     "What type of business do you run? For example, beauty salon, restaurant, or gym?",
    "description":  "Could you describe your business in a short sentence?",
    "phone":        "Could you say your phone number digit by digit?",
    "email":        "Could you spell out your email address?",
    "website":      "Could you say your website address? Or say skip.",
    "services":     "Could you name one service with its duration and price?",
    "workingHours": "What days and hours are you open?",
}

ACKNOWLEDGE_FALLBACKS = {
    "businessName": "Got it!",
    "industry":     "Perfect!",
    "description":  "Great, thanks for that!",
    "phone":        "Got your number!",
    "email":        "Got your email!",
    "website":      "Got your website!",
    "services":     "Got those services!",
    "workingHours": "Got your hours!",
}


# ── Groq LLM call ─────────────────────────────────────────────────────────────
async def groq_call(prompt: str, client: httpx.AsyncClient) -> str:
    headers = {
        "Authorization": f"Bearer {GROQ_API_KEY}",
        "Content-Type":  "application/json",
    }

    for model in [GROQ_MODEL, GROQ_FALLBACK_MODEL]:
        payload = {
            "model":       model,
            "messages":    [{"role": "user", "content": prompt}],
            "max_tokens":  300,
            "temperature": 0.2,
        }

        for attempt in range(3):
            try:
                resp = await client.post(
                    GROQ_URL, headers=headers, json=payload, timeout=15
                )

                if resp.status_code == 429:
                    wait = 2 * (attempt + 1)
                    logger.warning(f"[429] {model} rate limited, waiting {wait}s")
                    await asyncio.sleep(wait)
                    continue

                if resp.status_code == 401:
                    logger.error("[401] Invalid GROQ_API_KEY — check your .env")
                    return ""

                if resp.status_code in (400, 404):
                    logger.error(f"[{resp.status_code}] {model}: {resp.text[:200]}")
                    break

                resp.raise_for_status()
                text = resp.json()["choices"][0]["message"]["content"].strip()
                logger.debug(f"[OK] {model}")
                return text

            except httpx.HTTPStatusError as e:
                logger.error(f"[HTTP ERROR] {model}: {e}")
                break
            except Exception as e:
                logger.error(f"[ERROR] {model} attempt {attempt + 1}: {e}")
                await asyncio.sleep(1)

    logger.error("[GROQ FAILED] All models failed")
    return ""


# ── Process one user turn ─────────────────────────────────────────────────────
async def process_user_turn(
    user_text: str,
    step: str,
    collected: dict,
    next_step: str,
    client: httpx.AsyncClient,
) -> tuple[str, str, bool]:
    """Returns (extracted_value, reply_text, should_advance)"""

    # Handle skip without an API call
    if step in SKIPPABLE:
        t = user_text.lower().strip()
        if any(w in t for w in SKIP_WORDS):
            logger.info(f"[SKIP] {step}")
            next_q = STEP_QUESTIONS.get(next_step, "")
            return "", f"No problem! {next_q}", True

    prompt = f"""You are a friendly onboarding assistant for Nexaserv.

Field to collect: "{step}"
User said: "{user_text}"
Already collected: {json.dumps(collected)}
Next question (ask this if answer is valid): "{STEP_QUESTIONS.get(next_step, 'All done!')}"

Task:
1. Extract the value for "{step}" from what the user said.
2. If it is clear and specific, set valid=true and write a warm 1-sentence reply that acknowledges their answer and asks the next question.
3. If it is vague or missing, set valid=false and write a short clarification request.

Rules:
- extracted: just the raw value (e.g. "Rocky Salon", "9876543210", "Beauty and Wellness")
- If no clear value found, extracted must be "UNCLEAR"
- reply: plain spoken English only, no markdown, no bullets, no asterisks, max 2 sentences
- valid: true only if extracted has a real meaningful value

Reply with ONLY this JSON, no other text:
{{"extracted": "value or UNCLEAR", "reply": "your reply here", "valid": true}}"""

    raw = await groq_call(prompt, client)

    if raw:
        try:
            clean = re.sub(r'```json|```', '', raw).strip()
            match = re.search(r'\{.*\}', clean, re.DOTALL)
            if match:
                clean = match.group(0)

            data      = json.loads(clean)
            extracted = str(data.get("extracted", "")).strip()
            reply     = str(data.get("reply", "")).strip()
            valid     = bool(data.get("valid", False))

            logger.info(f"[EXTRACT] {step} → '{extracted}' valid={valid}")

            # Extra validation on top of LLM output
            if valid and extracted and extracted.upper() != "UNCLEAR":
                if step == "phone"        and len(re.sub(r'\D', '', extracted)) < 6: valid = False
                if step == "email"        and "@" not in extracted:                  valid = False
                if step == "businessName" and len(extracted.strip()) < 2:            valid = False
                if step == "description"  and len(extracted.split()) < 3:            valid = False

            if not valid or not extracted or extracted.upper() == "UNCLEAR":
                clarify = reply or CLARIFY_FALLBACKS.get(step, "Could you be more specific?")
                return "", clarify, False

            return extracted, reply, True

        except (json.JSONDecodeError, KeyError) as e:
            logger.error(f"[JSON ERROR] {e} | raw={raw[:200]}")

    logger.warning(f"[FALLBACK] step={step}")
    return "", CLARIFY_FALLBACKS.get(step, "Could you repeat that?"), False


# ── Utility ───────────────────────────────────────────────────────────────────
def clean_for_tts(text: str) -> str:
    text = re.sub(r'[*_~`#\-•]', '', text)
    text = re.sub(r'\s+', ' ', text)
    return text.strip()


# ── Entrypoint ────────────────────────────────────────────────────────────────
async def entrypoint(ctx: JobContext):
    logger.info(f"Starting voice agent for room: {ctx.room.name}")

    if not GROQ_API_KEY:
        logger.error("GROQ_API_KEY not found in environment! Add it to your .env file.")

    await ctx.connect(auto_subscribe=AutoSubscribe.AUDIO_ONLY)
    room = ctx.room

    http_client      = httpx.AsyncClient(timeout=15)
    collected_data   = {}
    current_step_idx = [0]

    def current_step() -> str:
        return STEPS[current_step_idx[0]] if current_step_idx[0] < len(STEPS) else "done"

    def next_step_name() -> str:
        idx = current_step_idx[0] + 1
        return STEPS[idx] if idx < len(STEPS) else "done"

    # Groq Whisper STT — free, no WebSocket disconnects, great Indian English
    stt = openai_stt.STT.with_groq(
        model="whisper-large-v3-turbo",
        language="en",
    )

    tts = deepgram.TTS(model="aura-asteria-en")
    vad = silero.VAD.load(min_silence_duration=0.9, activation_threshold=0.5)

    agent = Agent(
        instructions="You are a helpful onboarding assistant.",
        vad=vad, stt=stt, llm=None, tts=tts,
        min_endpointing_delay=0.7,
        max_endpointing_delay=3.5,
    )
    session = AgentSession()

    @session.on("user_input_transcribed")
    def on_user_input_transcribed(event):
        if not (event.is_final and event.transcript.strip()):
            return

        user_text = event.transcript.strip()
        logger.info(f"[USER] {user_text}")

        async def handle_turn():
            try:
                step = current_step()
                if step == "done":
                    return

                # Send user message to UI
                await room.local_participant.publish_data(
                    json.dumps({"action": "user_message", "text": user_text}).encode(),
                    reliable=True, topic="chat"
                )

                n_step = next_step_name()

                extracted, reply, should_advance = await process_user_turn(
                    user_text, step, collected_data, n_step, http_client
                )

                logger.info(f"[DECISION] step={step} advance={should_advance} extracted='{extracted}'")

                if should_advance:
                    if extracted and extracted.lower() not in SKIP_VALUES:
                        collected_data[step] = extracted
                        ui_field = FIELD_MAP.get(step, step)
                        await room.local_participant.publish_data(
                            json.dumps({"action": "fill_field", "field": ui_field, "value": extracted}).encode(),
                            reliable=True, topic="chat"
                        )
                    current_step_idx[0] += 1

                idx = current_step_idx[0]

                if not reply:
                    if should_advance:
                        ack   = ACKNOWLEDGE_FALLBACKS.get(step, "Got it!")
                        reply = f"{ack} {STEP_QUESTIONS.get(n_step, '')}"
                    else:
                        reply = CLARIFY_FALLBACKS.get(step, "Could you repeat that?")

                final_reply = clean_for_tts(reply)

                # Send AI reply to UI
                await room.local_participant.publish_data(
                    json.dumps({"action": "ai_message", "text": final_reply}).encode(),
                    reliable=True, topic="chat"
                )

                await asyncio.sleep(0.1)
                session.say(final_reply)

                # Step completion signals to UI
                if should_advance:
                    if idx == 1:
                        await room.local_participant.publish_data(
                            json.dumps({"action": "step_complete", "step": 1}).encode(),
                            reliable=True, topic="chat"
                        )
                    if idx == 6:
                        await room.local_participant.publish_data(
                            json.dumps({"action": "step_complete", "step": 2}).encode(),
                            reliable=True, topic="chat"
                        )
                    if idx >= len(STEPS):
                        await room.local_participant.publish_data(
                            json.dumps({"action": "step_complete", "step": 3}).encode(),
                            reliable=True, topic="chat"
                        )
                        await room.local_participant.publish_data(
                            json.dumps({"action": "voice_complete"}).encode(),
                            reliable=True, topic="chat"
                        )

            except Exception as e:
                logger.error(f"[ERROR] handle_turn: {e}", exc_info=True)

        asyncio.create_task(handle_turn())

    await session.start(agent, room=ctx.room)

    greeting = clean_for_tts(
        "Hi! I am your onboarding assistant for Nexaserv. "
        "I will ask you a few quick questions to set up your business profile. "
        "Let's start. What is your business name?"
    )
    logger.info("[AGENT] Greeting user...")

    await room.local_participant.publish_data(
        json.dumps({"action": "ai_message", "text": greeting}).encode(),
        reliable=True, topic="chat"
    )
    await asyncio.sleep(0.1)
    session.say(greeting)

    try:
        while True:
            await asyncio.sleep(3600)
    finally:
        await http_client.aclose()


if __name__ == "__main__":
    cli.run_app(WorkerOptions(entrypoint_fnc=entrypoint))