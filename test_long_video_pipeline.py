import json
import os
import re
import tempfile
import time
import unittest
from unittest.mock import patch

from long_video_pipeline import (
    FalGenerationError,
    LongVideoError,
    LongVideoManager,
    ProjectState,
    Scene,
    parse_plan_json,
    poll_fal_video,
    submit_fal_video,
    video_cost_cap,
)


class LongVideoPricingAndParsingTests(unittest.TestCase):
    def test_video_cost_cap_includes_model_duration_margin(self):
        self.assertEqual(video_cost_cap(12), 38.52)
        self.assertEqual(video_cost_cap(30), 96.3)
        with self.assertRaises(ValueError):
            video_cost_cap(11)

    def test_parse_plan_json_accepts_fenced_json_and_rejects_invalid_json(self):
        self.assertEqual(parse_plan_json('```json\n{"scenes": []}\n```'), {"scenes": []})
        with self.assertRaises(LongVideoError):
            parse_plan_json("لا توجد خطة صالحة")


class LongVideoProviderTests(unittest.TestCase):
    def test_fal_request_uses_fixed_model_and_checked_options(self):
        from long_video_pipeline import ProjectState, Scene

        scene = Scene(1, 1, "A desert sunrise", "يبدأ الاستكشاف الآن.")
        state = ProjectState("id", "موضوع", 12, global_style_prompt="cinematic", style_seed=7)
        with patch(
            "long_video_pipeline.fal_request",
            return_value={"request_id": "request-123"},
        ) as request:
            request_id = submit_fal_video(scene, state, "test-key")

        self.assertEqual(request_id, "request-123")
        endpoint = request.call_args.args[1]
        payload = request.call_args.args[3]
        self.assertEqual(endpoint, "https://queue.fal.run/minimax/h3-max/text-to-video")
        self.assertEqual(payload["resolution"], "480P")
        self.assertEqual(payload["duration"], 10.0)
        self.assertIn("A desert sunrise", payload["prompt"])

    def test_poll_reuses_fal_queue_and_extracts_video_url(self):
        with patch(
            "long_video_pipeline.fal_request",
            side_effect=[
                {"status": "COMPLETED"},
                {"video": {"url": "https://v3b.fal.media/files/clip.mp4"}},
            ],
        ) as request:
            url = poll_fal_video("request-123", "test-key", lambda _status: None)

        self.assertEqual(url, "https://v3b.fal.media/files/clip.mp4")
        self.assertTrue(request.call_args_list[0].args[1].endswith("/status"))
        self.assertTrue(request.call_args_list[1].args[1].endswith("/request-123"))

    def test_terminal_fal_failure_is_marked_retryable(self):
        with patch(
            "long_video_pipeline.fal_request",
            return_value={"status": "FAILED", "error": "Provider rejected the scene"},
        ):
            with self.assertRaises(FalGenerationError):
                poll_fal_video("request-123", "test-key", lambda _status: None)


class LongVideoPlanningTests(unittest.TestCase):
    def test_planning_persists_chapters_and_exact_scene_count_without_provider_calls(self):
        def fake_completion(messages, _api_key):
            system_prompt = messages[0]["content"]
            chapter_match = re.search(r"chapters على (\d+) فصول", system_prompt)
            if chapter_match:
                count = int(chapter_match.group(1))
                return json.dumps({
                    "title": "رحلة علمية",
                    "global_style_prompt": "cinematic documentary",
                    "chapters": [
                        {"title": f"فصل {index}", "summary": f"ملخص الفصل {index}"}
                        for index in range(1, count + 1)
                    ],
                })
            scene_match = re.search(r"أعد (\d+) مشهداً بالضبط", system_prompt)
            count = int(scene_match.group(1))
            return json.dumps({
                "scenes": [
                    {"visual_prompt": f"Visual {index}", "narration_text": f"تعليق {index}"}
                    for index in range(count)
                ],
            })

        with tempfile.TemporaryDirectory() as directory, patch.dict(
            os.environ, {"GEMINI_API_KEY": "test-key"}, clear=True
        ):
            manager = LongVideoManager(directory, fake_completion)
            project = manager.create_project("فيلم عن المريخ", 12)
            project_id = project["projectId"]
            for _ in range(200):
                project = manager.get_public_project(project_id)
                if project["status"] != "planning":
                    break
                time.sleep(0.01)

            self.assertEqual(project["status"], "ready")
            self.assertTrue(project["planComplete"])
            self.assertEqual(project["sceneCount"], 72)
            self.assertEqual(len(project["chapters"]), 3)
            self.assertEqual(project["previewScenes"][0]["scene_id"], 1)

    def test_planning_rejects_paths_that_are_not_project_ids(self):
        with tempfile.TemporaryDirectory() as directory:
            manager = LongVideoManager(directory, lambda _messages, _key: "{}")
            with self.assertRaises(LongVideoError):
                manager.get_public_project("../outside")

    def test_generation_resumes_from_checkpoints_and_assembles_mocked_media(self):
        def write_file(_value, path):
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(b"mock media")
            return path

        def download_mock(_url, path, _max_bytes):
            return write_file(None, path)

        with tempfile.TemporaryDirectory() as directory, patch.dict(
            os.environ, {"FAL_KEY": "test-key"}, clear=True
        ):
            manager = LongVideoManager(directory, lambda _messages, _key: "{}")
            project_id = "f1b5b620-10f3-4f4e-9fef-5111ca1cb191"
            state = ProjectState(
                project_id=project_id,
                prompt="فيلم عن المريخ",
                target_minutes=12,
                plan_complete=True,
                status="ready",
                scenes=[Scene(1, 1, "A sunrise on Mars", "نبدأ الرحلة إلى المريخ.")],
            )
            manager._save(state)

            with (
                patch.object(manager, "_check_generation_ready"),
                patch("long_video_pipeline.probe_duration", return_value=10.0),
                patch("long_video_pipeline.synthesize_google_audio", side_effect=write_file),
                patch("long_video_pipeline.submit_fal_video", return_value="request-123"),
                patch(
                    "long_video_pipeline.poll_fal_video",
                    return_value="https://v3b.fal.media/files/clip.mp4",
                ),
                patch("long_video_pipeline.download_fal_video", side_effect=download_mock),
                patch("long_video_pipeline.mux_scene", side_effect=lambda _v, _a, out: write_file(None, out)),
                patch("long_video_pipeline.assemble_final_video", side_effect=lambda _d, _s, out: write_file(None, out)),
            ):
                manager.start_generation(project_id, True, 38.52)
                for _ in range(200):
                    project = manager.get_public_project(project_id)
                    if project["status"] != "generating":
                        break
                    time.sleep(0.01)

                self.assertEqual(project["status"], "completed")
                self.assertEqual(project["completedScenes"], 1)
                self.assertTrue(project["finalVideoAvailable"])
                self.assertTrue(manager.final_video(project_id).is_file())
