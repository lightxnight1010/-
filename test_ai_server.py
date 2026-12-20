import json
import os
from pathlib import Path
import io
from contextlib import redirect_stdout
import tempfile
import threading
import unittest
from unittest.mock import patch
from urllib.error import HTTPError
from urllib.request import Request, urlopen
from http.server import ThreadingHTTPServer

import ai_server


class LocalEnvFileTests(unittest.TestCase):
    def test_loads_values_without_overriding_existing_environment(self):
        with tempfile.TemporaryDirectory() as directory:
            env_path = Path(directory) / ".env"
            env_path.write_text(
                "GEMINI_API_KEY=file-key\n"
                "YOUTUBE_API_KEY='youtube=key'\n"
                "OPENAI_API_KEY=openai-key\n"
                "ANTHROPIC_API_KEY=anthropic-key\n",
                encoding="utf-8",
            )
            with patch.dict(os.environ, {"GEMINI_API_KEY": "shell-key"}, clear=True):
                ai_server.load_local_env_file(env_path)

                self.assertEqual(os.environ["GEMINI_API_KEY"], "shell-key")
                self.assertEqual(os.environ["YOUTUBE_API_KEY"], "youtube=key")
                self.assertEqual(os.environ["OPENAI_API_KEY"], "openai-key")
                self.assertEqual(os.environ["ANTHROPIC_API_KEY"], "anthropic-key")

    def test_rejects_unsupported_settings(self):
        with tempfile.TemporaryDirectory() as directory:
            env_path = Path(directory) / ".env"
            env_path.write_text("UNSUPPORTED=value\n", encoding="utf-8")

            with self.assertRaisesRegex(ValueError, r"\.env:1"):
                ai_server.load_local_env_file(env_path)

    def test_warns_and_ignores_placeholder_provider_settings(self):
        with tempfile.TemporaryDirectory() as directory:
            env_path = Path(directory) / ".env"
            env_path.write_text(
                "VIDEO_API_BASE_URL=https://example.invalid\n"
                "VIDEO_API_KEY=placeholder\n",
                encoding="utf-8",
            )
            output = io.StringIO()
            with patch.dict(os.environ, {}, clear=True), redirect_stdout(output):
                ai_server.load_local_env_file(env_path)

            self.assertNotIn("VIDEO_API_BASE_URL", os.environ)
            self.assertNotIn("VIDEO_API_KEY", os.environ)
            self.assertIn("VIDEO_API_BASE_URL is not used", output.getvalue())


class DockerDeploymentTests(unittest.TestCase):
    def test_requirements_file_is_in_docker_context_and_not_ignored(self):
        requirements_path = ai_server.ROOT / "requirements.txt"
        self.assertTrue(requirements_path.is_file())

        dockerfile = (ai_server.ROOT / "Dockerfile").read_text(encoding="utf-8")
        self.assertIn("COPY requirements.txt /app/requirements.txt", dockerfile)
        self.assertIn(
            "python -m pip install --no-cache-dir --requirement /app/requirements.txt",
            dockerfile,
        )

        for ignore_name in (".dockerignore", ".gitignore"):
            ignore_path = ai_server.ROOT / ignore_name
            if not ignore_path.exists():
                continue
            ignored_patterns = [
                line.strip()
                for line in ignore_path.read_text(encoding="utf-8").splitlines()
                if line.strip() and not line.lstrip().startswith("#")
            ]
            self.assertNotIn("requirements.txt", ignored_patterns)
            self.assertNotIn("*.txt", ignored_patterns)
            if ignore_name == ".dockerignore":
                self.assertIn(".env", ignored_patterns)

    def test_api_key_prompt_is_skipped_when_render_sets_port(self):
        class InteractiveStdin(io.StringIO):
            def isatty(self):
                return True

        with (
            patch.dict(os.environ, {"PORT": "10000"}, clear=True),
            patch("ai_server.sys.stdin", InteractiveStdin()),
            patch("ai_server.getpass.getpass") as getpass,
        ):
            ai_server.prompt_for_api_keys()

        getpass.assert_not_called()

    def test_server_uses_render_port_and_listens_on_all_interfaces(self):
        server = unittest.mock.Mock()
        with (
            patch.dict(
                os.environ,
                {"PORT": "10000", "APP_PORT": "4173", "APP_HOST": "127.0.0.1"},
                clear=True,
            ),
            patch("ai_server.prompt_for_api_keys"),
            patch("ai_server.get_long_video_manager"),
            patch("ai_server.ThreadingHTTPServer", return_value=server) as server_factory,
        ):
            ai_server.main()

        server_factory.assert_called_once_with(("0.0.0.0", 10000), ai_server.ChannelAIHandler)
        self.assertTrue(server.daemon_threads)
        server.serve_forever.assert_called_once_with()


class YouTubeChannelDataTests(unittest.TestCase):
    def test_decodes_arabic_handle_and_collects_public_channel_and_video_data(self):
        channel_url = "https://www.youtube.com/@%D8%A7%D8%A8%D9%88%D8%B9%D8%B2%D8%A7%D9%85_101"
        responses = [
            {
                "items": [
                    {
                        "snippet": {
                            "title": "قناة أبو عزام",
                            "description": "محتوى تجريبي",
                            "publishedAt": "2022-01-01T00:00:00Z",
                        },
                        "statistics": {"subscriberCount": "1200", "viewCount": "9000"},
                        "contentDetails": {"relatedPlaylists": {"uploads": "uploads-id"}},
                    }
                ]
            },
            {
                "items": [
                    {
                        "snippet": {
                            "title": "أحدث مقطع",
                            "description": "وصف المقطع",
                            "publishedAt": "2025-01-01T00:00:00Z",
                        },
                        "contentDetails": {"videoId": "video-id"},
                    }
                ]
            },
            {
                "items": [
                    {
                        "id": "video-id",
                        "statistics": {"viewCount": "250", "likeCount": "12"},
                    }
                ]
            },
        ]

        with patch("ai_server.youtube_api_get", side_effect=responses) as api_get:
            result = ai_server.fetch_public_channel_data(channel_url, "test-key")

        self.assertEqual(api_get.call_args_list[0].args[1]["forHandle"], "@ابوعزام_101")
        self.assertEqual(result["name"], "قناة أبو عزام")
        self.assertEqual(result["statistics"]["subscribers"], "1200")
        self.assertEqual(result["recentVideos"][0]["title"], "أحدث مقطع")
        self.assertEqual(result["recentVideos"][0]["views"], "250")
        self.assertEqual(result["recentVideos"][0]["likes"], "12")
        self.assertEqual(result["recentVideos"][0]["comments"], "غير متاح")

    def test_rejects_non_youtube_channel_url(self):
        with self.assertRaises(ValueError):
            ai_server.youtube_handle_from_url("https://example.com/@channel")


class AIProviderTests(unittest.TestCase):
    def test_openai_responses_api_receives_instructions_and_extracts_text(self):
        messages = [
            {"role": "system", "content": "System prompt"},
            {"role": "user", "content": "Hello"},
        ]
        response_data = {
            "output": [
                {"type": "reasoning", "summary": []},
                {
                    "type": "message",
                    "content": [
                        {"type": "output_text", "text": "First part"},
                        {"type": "output_text", "text": "Second part"},
                    ],
                },
            ]
        }
        with patch("ai_server.provider_api_post", return_value=response_data) as api_post:
            reply = ai_server.openai_chat_completion(messages, "test-key")

        payload = api_post.call_args.args[2]
        self.assertEqual(payload["instructions"], "System prompt")
        self.assertEqual(payload["input"], [{"role": "user", "content": "Hello"}])
        self.assertEqual(reply, "First part\nSecond part")

    def test_anthropic_messages_api_receives_system_separately(self):
        messages = [
            {"role": "system", "content": "System prompt"},
            {"role": "user", "content": "Hello"},
        ]
        with patch(
            "ai_server.provider_api_post",
            return_value={"content": [{"type": "text", "text": "Claude reply"}]},
        ) as api_post:
            reply = ai_server.anthropic_chat_completion(messages, "test-key")

        payload = api_post.call_args.args[2]
        self.assertEqual(payload["system"], "System prompt")
        self.assertEqual(payload["messages"], [{"role": "user", "content": "Hello"}])
        self.assertEqual(reply, "Claude reply")

    def test_compare_reports_missing_provider_keys_without_sending_requests(self):
        with patch.dict(os.environ, {}, clear=True):
            responses = ai_server.compare_provider_responses([
                {"role": "system", "content": "System prompt"},
                {"role": "user", "content": "Hello"},
            ])

        self.assertEqual([item["provider"] for item in responses], ["gemini", "chatgpt", "claude"])
        self.assertTrue(all("error" in item for item in responses))

    def test_compare_keeps_successful_provider_results_when_another_provider_fails(self):
        messages = [{"role": "user", "content": "Hello"}]
        with patch.dict(
            os.environ,
            {
                "GEMINI_API_KEY": "gemini-test",
                "OPENAI_API_KEY": "openai-test",
                "ANTHROPIC_API_KEY": "anthropic-test",
            },
            clear=True,
        ):
            with (
                patch("ai_server.gemini_chat_completion", return_value="Gemini reply"),
                patch("ai_server.openai_chat_completion", side_effect=ai_server.AIProviderError("OpenAI unavailable")),
                patch("ai_server.anthropic_chat_completion", return_value="Claude reply"),
            ):
                responses = ai_server.compare_provider_responses(messages)

        self.assertEqual(responses[0]["reply"], "Gemini reply")
        self.assertEqual(responses[1]["error"], "OpenAI unavailable")
        self.assertEqual(responses[2]["reply"], "Claude reply")


class LongVideoAccessTests(unittest.TestCase):
    def test_long_video_status_requires_owner_token(self):
        server = ThreadingHTTPServer(("127.0.0.1", 0), ai_server.ChannelAIHandler)
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            with patch.dict(os.environ, {"LONG_VIDEO_ACCESS_TOKEN": "test-only-token-" + "x" * 32}):
                request = Request(
                    f"http://127.0.0.1:{server.server_port}/api/long-video/projects/not-a-project"
                )
                with self.assertRaises(HTTPError) as error:
                    urlopen(request, timeout=5)
                self.assertEqual(error.exception.code, 401)
        finally:
            server.shutdown()
            server.server_close()
            thread.join(timeout=5)

    def test_api_config_asset_is_served_as_javascript(self):
        server = ThreadingHTTPServer(("127.0.0.1", 0), ai_server.ChannelAIHandler)
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            with urlopen(
                f"http://127.0.0.1:{server.server_port}/api-config.js",
                timeout=5,
            ) as response:
                self.assertEqual(response.status, 200)
                self.assertIn("javascript", response.headers.get("Content-Type", ""))
                self.assertIn(b"SITE_API_BASE_URL", response.read())
        finally:
            server.shutdown()
            server.server_close()
            thread.join(timeout=5)

    def test_multipage_site_pages_and_navigation_assets_are_served(self):
        server = ThreadingHTTPServer(("127.0.0.1", 0), ai_server.ChannelAIHandler)
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            cases = {
                "/videos.html": ("text/html", "مقاطع القناة"),
                "/ai-assistant.html": ("text/html", "Madar AI"),
                "/schedule.html": ("text/html", "مواعيد النشر"),
                "/channel-links.html": ("text/html", "روابط القناة"),
                "/site-navigation.js": ("javascript", "site-navigation"),
                "/site-navigation.css": ("text/css", "position: sticky"),
                "/channel-data.js": ("javascript", "CHANNEL_DATA"),
            }
            for path, (expected_type, expected_text) in cases.items():
                with self.subTest(path=path):
                    with urlopen(f"http://127.0.0.1:{server.server_port}{path}", timeout=5) as response:
                        self.assertEqual(response.status, 200)
                        self.assertIn(expected_type, response.headers.get("Content-Type", ""))
                        self.assertIn(expected_text.encode("utf-8"), response.read())
        finally:
            server.shutdown()
            server.server_close()
            thread.join(timeout=5)

    def test_long_video_creation_rejects_cross_origin_requests(self):
        server = ThreadingHTTPServer(("127.0.0.1", 0), ai_server.ChannelAIHandler)
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            with patch.dict(os.environ, {"LONG_VIDEO_ACCESS_TOKEN": "test-only-token-" + "x" * 32}):
                request = Request(
                    f"http://127.0.0.1:{server.server_port}/api/long-video/projects",
                    data=b'{"prompt":"test","targetMinutes":12}',
                    headers={
                        "Content-Type": "application/json",
                        "Origin": "https://evil.example",
                        "X-Long-Video-Token": "test-only-token-" + "x" * 32,
                    },
                    method="POST",
                )
                with self.assertRaises(HTTPError) as error:
                    urlopen(request, timeout=5)
                self.assertEqual(error.exception.code, 403)
        finally:
            server.shutdown()
            server.server_close()
            thread.join(timeout=5)

    def test_allowed_frontend_origin_passes_cors_preflight(self):
        server = ThreadingHTTPServer(("127.0.0.1", 0), ai_server.ChannelAIHandler)
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            with patch.dict(os.environ, {"APP_ALLOWED_ORIGINS": "https://abu3zam.vercel.app"}):
                request = Request(
                    f"http://127.0.0.1:{server.server_port}/api/long-video/projects",
                    headers={
                        "Origin": "https://abu3zam.vercel.app",
                        "Access-Control-Request-Method": "POST",
                        "Access-Control-Request-Headers": "content-type,x-long-video-token",
                    },
                    method="OPTIONS",
                )
                with urlopen(request, timeout=5) as response:
                    self.assertEqual(response.status, 204)
                    self.assertEqual(
                        response.headers.get("Access-Control-Allow-Origin"),
                        "https://abu3zam.vercel.app",
                    )
                    self.assertIn(
                        "X-Long-Video-Token",
                        response.headers.get("Access-Control-Allow-Headers", ""),
                    )
        finally:
            server.shutdown()
            server.server_close()
            thread.join(timeout=5)

    def test_allowed_frontend_origin_reaches_project_handler(self):
        server = ThreadingHTTPServer(("127.0.0.1", 0), ai_server.ChannelAIHandler)
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        token = "test-only-token-" + "x" * 32
        try:
            with (
                patch.dict(
                    os.environ,
                    {
                        "APP_ALLOWED_ORIGINS": "https://abu3zam.vercel.app",
                        "LONG_VIDEO_ACCESS_TOKEN": token,
                        "GEMINI_API_KEY": "",
                    },
                ),
                patch("ai_server.get_long_video_manager", return_value=object()),
            ):
                request = Request(
                    f"http://127.0.0.1:{server.server_port}/api/long-video/projects",
                    data=b'{"prompt":"test","targetMinutes":12}',
                    headers={
                        "Content-Type": "application/json",
                        "Origin": "https://abu3zam.vercel.app",
                        "X-Long-Video-Token": token,
                    },
                    method="POST",
                )
                with self.assertRaises(HTTPError) as error:
                    urlopen(request, timeout=5)
                self.assertEqual(error.exception.code, 503)
                self.assertEqual(
                    error.exception.headers.get("Access-Control-Allow-Origin"),
                    "https://abu3zam.vercel.app",
                )
                payload = json.loads(error.exception.read().decode("utf-8"))
                self.assertIn("GEMINI_API_KEY", payload["error"])
        finally:
            server.shutdown()
            server.server_close()
            thread.join(timeout=5)


if __name__ == "__main__":
    unittest.main()
