import os
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

import ai_server


class LocalEnvFileTests(unittest.TestCase):
    def test_loads_values_without_overriding_existing_environment(self):
        with tempfile.TemporaryDirectory() as directory:
            env_path = Path(directory) / ".env"
            env_path.write_text(
                "GEMINI_API_KEY=file-key\nYOUTUBE_API_KEY='youtube=key'\n",
                encoding="utf-8",
            )
            with patch.dict(os.environ, {"GEMINI_API_KEY": "shell-key"}, clear=True):
                ai_server.load_local_env_file(env_path)

                self.assertEqual(os.environ["GEMINI_API_KEY"], "shell-key")
                self.assertEqual(os.environ["YOUTUBE_API_KEY"], "youtube=key")

    def test_rejects_unsupported_settings(self):
        with tempfile.TemporaryDirectory() as directory:
            env_path = Path(directory) / ".env"
            env_path.write_text("UNSUPPORTED=value\n", encoding="utf-8")

            with self.assertRaisesRegex(ValueError, r"\.env:1"):
                ai_server.load_local_env_file(env_path)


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


if __name__ == "__main__":
    unittest.main()
