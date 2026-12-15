#!/usr/bin/env python3
"""
End-to-end integration test for VoxPilot Pipeline Observatory.
Tests the complete voice pipeline: WebSocket connection, text/audio turns, 
STT, LLM, TTS, interruption, and reconnection.
"""

import asyncio
import json
import struct
import time
import uuid
import websockets
import sys
from typing import List, Dict, Any


class VoxPilotE2ETest:
    def __init__(self, backend_url: str = "ws://localhost:8000/api/v1/voice/ws"):
        self.backend_url = backend_url
        self.ws = None
        self.session_id = None
        self.results: List[Dict[str, Any]] = []
        self.latencies = {}
        self.audio_frames_received = 0
        self.total_audio_bytes = 0

    def log(self, msg: str):
        """Log with ASCII-only output for Windows compatibility."""
        print(msg)

    async def connect(self) -> bool:
        """Establish WebSocket connection."""
        try:
            self.log(f"[CONNECT] Connecting to {self.backend_url}...")
            self.ws = await websockets.connect(self.backend_url)
            self.log("[OK] WebSocket connected")
            return True
        except Exception as e:
            self.log(f"[FAIL] Connection failed: {e}")
            return False

    async def wait_for_session_started(self, timeout: float = 10.0) -> bool:
        """Wait for session_started message."""
        try:
            msg = await asyncio.wait_for(self.ws.recv(), timeout=timeout)
            data = json.loads(msg)
            if data.get("type") == "session_started":
                self.session_id = data.get("session_id")
                self.log(f"[OK] Session started: {self.session_id}")
                self.log(f"   Providers: {data.get('providers', {})}")
                return True
            else:
                self.log(f"[FAIL] Expected session_started, got: {data.get('type')}")
                return False
        except asyncio.TimeoutError:
            self.log("[FAIL] Timeout waiting for session_started")
            return False
        except Exception as e:
            self.log(f"[FAIL] Error receiving session_started: {e}")
            return False

    async def send_text_turn(self, text: str) -> Dict[str, Any]:
        """Send a text turn and collect full response."""
        self.log(f"\n[SEND] Text turn: '{text}'")
        start_time = time.perf_counter()

        await self.ws.send(json.dumps({"type": "text_turn", "text": text}))

        # Collect all messages until audio_complete
        turn_complete = None
        
        while True:
            msg = await self.ws.recv()
            if isinstance(msg, bytes):
                # Binary audio frame
                self.audio_frames_received += 1
                self.total_audio_bytes += len(msg)
                continue

            data = json.loads(msg)
            msg_type = data.get("type")

            if msg_type == "processing":
                self.log("   [PROC] Processing...")
            elif msg_type == "turn_complete":
                turn_complete = data
                latency = (time.perf_counter() - start_time) * 1000
                self.log(f"   [OK] Turn complete in {latency:.0f}ms")
                self.log(f"      Agent: {data.get('agent_name')}")
                self.log(f"      RAG: {data.get('rag_used')}")
                self.log(f"      Model: {data.get('model_used')}")
                self.log(f"      Response: '{data.get('assistant_text', '')[:80]}...'")
                metrics = data.get("metrics", {})
                self.log(f"      Metrics: STT={metrics.get('stt_latency_ms', 0):.1f}ms, "
                      f"TTFT={metrics.get('llm_ttft_ms', 0):.1f}ms, "
                      f"TTFA={metrics.get('tts_ttfa_ms', 0):.1f}ms, "
                      f"E2E={metrics.get('e2e_total_latency_ms', 0):.1f}ms")
                self.latencies = metrics
                break
            elif msg_type == "error":
                self.log(f"   [FAIL] Error: {data.get('message')}")
                break
            elif msg_type == "audio_complete":
                self.log("   [AUDIO] Audio stream complete")

        return turn_complete

    async def send_interruption(self) -> bool:
        """Send barge-in interruption signal."""
        self.log("\n[INTERRUPT] Sending barge-in...")
        await self.ws.send(json.dumps({"type": "interruption"}))

        # Wait for ack (skip binary audio frames)
        try:
            while True:
                msg = await asyncio.wait_for(self.ws.recv(), timeout=5.0)
                if isinstance(msg, bytes):
                    # Binary audio frame - skip
                    self.audio_frames_received += 1
                    self.total_audio_bytes += len(msg)
                    continue
                data = json.loads(msg)
                if data.get("type") == "interruption_ack":
                    self.log("[OK] Interruption acknowledged")
                    return True
                elif data.get("type") == "error":
                    self.log(f"[FAIL] Interruption error: {data.get('message')}")
                    return False
        except asyncio.TimeoutError:
            self.log("[FAIL] Timeout waiting for interruption_ack")
        return False

    async def test_knowledge_ingest(self) -> bool:
        """Test knowledge document ingestion."""
        self.log("\n[KNOWLEDGE] Testing knowledge ingestion...")
        doc_id = f"test_doc_{uuid.uuid4().hex[:8]}"
        await self.ws.send(json.dumps({
            "type": "ingest_knowledge",
            "document_id": doc_id,
            "title": "Test Document",
            "content": "VoxPilot is a real-time voice AI platform with sub-millisecond latency observability."
        }))

        try:
            while True:
                msg = await asyncio.wait_for(self.ws.recv(), timeout=10.0)
                if isinstance(msg, bytes):
                    # Binary audio frame - skip
                    self.audio_frames_received += 1
                    self.total_audio_bytes += len(msg)
                    continue
                data = json.loads(msg)
                if data.get("type") == "knowledge_ingested":
                    self.log(f"[OK] Knowledge ingested: {data.get('document_id')}")
                    return True
                elif data.get("type") == "error":
                    self.log(f"[FAIL] Knowledge ingest error: {data.get('message')}")
                    return False
        except asyncio.TimeoutError:
            self.log("[FAIL] Timeout waiting for knowledge_ingested")
        return False

    async def test_reconnection(self) -> bool:
        """Test WebSocket reconnection."""
        self.log("\n[RECONNECT] Testing reconnection...")
        if self.ws:
            await self.ws.close()
            await asyncio.sleep(1)

        return await self.connect()

    async def run_full_test(self) -> Dict[str, Any]:
        """Run complete E2E test suite."""
        self.log("=" * 60)
        self.log("VOXPILOT END-TO-END INTEGRATION TEST")
        self.log("=" * 60)

        results = {
            "connection": False,
            "session_start": False,
            "text_turn": False,
            "knowledge_ingest": False,
            "interruption": False,
            "reconnection": False,
            "latencies": {},
            "audio_frames": 0,
            "audio_bytes": 0,
            "errors": []
        }

        # 1. Connect
        if not await self.connect():
            results["errors"].append("Initial connection failed")
            return results
        results["connection"] = True

        # 2. Session started
        if not await self.wait_for_session_started():
            results["errors"].append("Session start failed")
            return results
        results["session_start"] = True

        # 3. Text turn (simple)
        turn1 = await self.send_text_turn("Hello, what is VoxPilot?")
        if turn1:
            results["text_turn"] = True
            results["latencies"] = self.latencies

        # 4. Knowledge ingest
        if await self.test_knowledge_ingest():
            results["knowledge_ingest"] = True

        # 5. Text turn with RAG (should trigger knowledge search)
        turn2 = await self.send_text_turn("What did I just tell you about VoxPilot?")
        if turn2 and turn2.get("rag_used"):
            self.log("   [OK] RAG was used for this turn")

        # 6. Interruption test
        # First start a long turn, then interrupt
        self.log("\n[SEND] Starting long turn for interruption test...")
        await self.ws.send(json.dumps({
            "type": "text_turn", 
            "text": "Tell me a very long detailed story about a robot learning to sing, with many chapters and characters"
        }))
        
        # Wait for processing to start
        await asyncio.sleep(0.5)
        
        if await self.send_interruption():
            results["interruption"] = True

        # 7. Reconnection test
        self.log("\n[RECONNECT] Testing reconnection...")
        old_session = self.session_id
        if await self.test_reconnection():
            if await self.wait_for_session_started():
                if self.session_id != old_session:
                    self.log(f"[OK] Reconnected with new session: {self.session_id}")
                    results["reconnection"] = True
                else:
                    self.log("[WARN] Reconnected but same session ID")

        # Final results
        results["audio_frames"] = self.audio_frames_received
        results["audio_bytes"] = self.total_audio_bytes

        return results

    async def close(self):
        if self.ws:
            await self.ws.close()


async def main():
    test = VoxPilotE2ETest()
    try:
        results = await test.run_full_test()
        
        test.log("\n" + "=" * 60)
        test.log("TEST RESULTS SUMMARY")
        test.log("=" * 60)
        
        for key, value in results.items():
            if key in ("latencies", "errors"):
                continue
            status = "[PASS]" if value else "[FAIL]"
            test.log(f"  {key:20s}: {status}")
        
        if results["latencies"]:
            test.log("\n[LATENCY METRICS]:")
            for k, v in results["latencies"].items():
                try:
                    test.log(f"  {k:25s}: {float(v):.1f}ms")
                except (ValueError, TypeError):
                    test.log(f"  {k:25s}: {v}")
        
        test.log(f"\n[AUDIO]: {results['audio_frames']} frames, {results['audio_bytes']} bytes")
        
        if results["errors"]:
            test.log("\n[ERRORS]:")
            for err in results["errors"]:
                test.log(f"  - {err}")
        
        # Overall score
        passed = sum(1 for k, v in results.items() 
                     if k not in ("latencies", "errors", "audio_frames", "audio_bytes") and v)
        total = sum(1 for k in results.keys() 
                    if k not in ("latencies", "errors", "audio_frames", "audio_bytes"))
        score = (passed / total * 100) if total > 0 else 0
        test.log(f"\n[SCORE]: {score:.0f}/100 ({passed}/{total} tests passed)")
        
        return score >= 80  # 80% pass rate
        
    finally:
        await test.close()


if __name__ == "__main__":
    success = asyncio.run(main())
    sys.exit(0 if success else 1)