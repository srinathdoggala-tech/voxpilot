"""Cartesia Text-To-Speech Provider — Real WebSocket Streaming Implementation."""

import asyncio
import json
import logging
import uuid
from typing import AsyncGenerator, Optional
from voxpilot.providers.tts.base import TTSProvider, TTSAudioFrame

logger = logging.getLogger("voxpilot.providers.tts.cartesia")

_CARTESIA_WS_URL = "wss://api.cartesia.ai/tts/websocket"
_CARTESIA_REST_URL = "https://api.cartesia.ai/tts/bytes"


class CartesiaTTSProvider(TTSProvider):
    """Cartesia Sonic high-speed streaming TTS provider."""

    def __init__(
        self,
        api_key: Optional[str] = None,
        model: str = "sonic-english",
        voice_id: str = "a0e99841-438c-4a64-b679-ae501e7d6091",  # Default Cartesia voice
        sample_rate: int = 16000,
    ):
        self.api_key = api_key
        self.model = model
        self.voice_id = voice_id
        self.sample_rate = sample_rate
        self._ws: Optional[object] = None  # websocket connection
        self._ws_connected = False

    async def _ensure_ws_connection(self) -> None:
        """Establish WebSocket connection to Cartesia if not already connected."""
        if self._ws_connected and self._ws:
            return

        if not self.api_key:
            logger.warning("Cartesia API key missing — cannot establish WebSocket connection")
            return

        try:
            import websockets
            headers = {
                "Authorization": f"Bearer {self.api_key}",
                "Cartesia-Version": "2024-06-10",
            }
            self._ws = await websockets.connect(
                _CARTESIA_WS_URL,
                additional_headers=headers,
                ping_interval=20,
                ping_timeout=10,
            )
            self._ws_connected = True
            logger.info("Cartesia WebSocket connection established")
        except Exception as exc:
            logger.error(f"Failed to connect to Cartesia WebSocket: {exc}")
            self._ws_connected = False
            self._ws = None

    async def synthesize(self, text: str, voice_id: Optional[str] = None) -> bytes:
        """Synthesize text using Cartesia REST API (for complete audio)."""
        if not self.api_key:
            logger.warning("Cartesia API key missing — returning silence")
            return b"\x00\x00" * 3200

        try:
            import httpx
            voice = voice_id or self.voice_id
            payload = {
                "model_id": self.model,
                "transcript": text,
                "voice": {"mode": "id", "id": voice},
                "output_format": {
                    "container": "raw",
                    "encoding": "pcm_s16le",
                    "sample_rate": self.sample_rate,
                },
            }
            headers = {
                "Authorization": f"Bearer {self.api_key}",
                "Content-Type": "application/json",
                "Cartesia-Version": "2024-06-10",
            }
            async with httpx.AsyncClient(timeout=30.0) as client:
                resp = await client.post(
                    _CARTESIA_REST_URL,
                    json=payload,
                    headers=headers,
                )
                resp.raise_for_status()
                return resp.content
        except Exception as exc:
            logger.error(f"Cartesia REST synthesis failed: {exc}")
            return b"\x00\x00" * 3200

    async def synthesize_stream(
        self,
        text: str,
        voice_id: Optional[str] = None,
    ) -> AsyncGenerator[TTSAudioFrame, None]:
        """Stream TTS audio via Cartesia WebSocket API for low-latency playback."""
        if not self.api_key:
            logger.warning("Cartesia API key missing — yielding silence")
            yield TTSAudioFrame(
                audio_bytes=b"\x00\x00" * 1600,
                sample_rate=self.sample_rate,
                is_final=True,
                duration_seconds=0.1,
            )
            return

        await self._ensure_ws_connection()

        if not self._ws_connected or not self._ws:
            logger.error("Cartesia WebSocket not connected — falling back to REST")
            audio_bytes = await self.synthesize(text, voice_id)
            if audio_bytes:
                yield TTSAudioFrame(
                    audio_bytes=audio_bytes,
                    sample_rate=self.sample_rate,
                    is_final=True,
                    duration_seconds=len(audio_bytes) / (self.sample_rate * 2),
                )
            return

        voice = voice_id or self.voice_id
        context_id = str(uuid.uuid4())

        try:
            import websockets
            ws = self._ws

            # Send synthesis request
            request = {
                "context_id": context_id,
                "model_id": self.model,
                "transcript": text,
                "voice": {"mode": "id", "id": voice},
                "output_format": {
                    "container": "raw",
                    "encoding": "pcm_s16le",
                    "sample_rate": self.sample_rate,
                },
                "continue": False,
            }
            await ws.send(json.dumps(request))

            # Stream audio chunks
            chunk_count = 0
            while True:
                try:
                    message = await asyncio.wait_for(ws.recv(), timeout=5.0)
                    data = json.loads(message)

                    if data.get("type") == "audio":
                        # Decode base64 audio chunk
                        import base64
                        audio_b64 = data.get("data", "")
                        if audio_b64:
                            audio_bytes = base64.b64decode(audio_b64)
                            chunk_count += 1
                            duration = len(audio_bytes) / (self.sample_rate * 2)
                            yield TTSAudioFrame(
                                audio_bytes=audio_bytes,
                                sample_rate=self.sample_rate,
                                is_final=False,
                                duration_seconds=duration,
                            )

                    elif data.get("type") == "done":
                        # Final chunk
                        duration = 0.0
                        if chunk_count > 0:
                            # Approximate duration from chunks
                            duration = 0.1
                        yield TTSAudioFrame(
                            audio_bytes=b"",
                            sample_rate=self.sample_rate,
                            is_final=True,
                            duration_seconds=duration,
                        )
                        break

                    elif data.get("type") == "error":
                        logger.error(f"Cartesia TTS error: {data.get('message', 'Unknown error')}")
                        break

                except asyncio.TimeoutError:
                    logger.warning("Cartesia WebSocket recv timeout")
                    break
                except Exception as exc:
                    logger.error(f"Error receiving Cartesia audio: {exc}")
                    break

        except Exception as exc:
            logger.error(f"Cartesia WebSocket streaming failed: {exc}")
            # Fallback to REST
            audio_bytes = await self.synthesize(text, voice_id)
            if audio_bytes:
                yield TTSAudioFrame(
                    audio_bytes=audio_bytes,
                    sample_rate=self.sample_rate,
                    is_final=True,
                    duration_seconds=len(audio_bytes) / (self.sample_rate * 2),
                )

    async def close(self) -> None:
        """Close WebSocket connection."""
        if self._ws:
            try:
                await self._ws.close()
            except Exception:
                pass
            self._ws = None
            self._ws_connected = False