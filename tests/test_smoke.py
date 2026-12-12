import unittest

from app import app


class ChristmasSmokeTests(unittest.TestCase):
    def setUp(self):
        self.client = app.test_client()

    def test_routes_use_their_own_assets(self):
        cases = (
            ("/", ("/static/style.css", "/static/script.js"), ("jsdelivr.net", "/static/experience.js")),
            ("/lab/3d", ("/static/lab-3d.js", "three@0.187.0"), ("/static/experience.js",)),
            ("/experience", ("/static/experience.css", "/static/experience.js", "three@0.187.0"), ("/static/lab-3d.js",)),
        )
        for route, required, absent in cases:
            with self.subTest(route=route), self.client.get(route) as response:
                self.assertEqual(response.status_code, 200)
                self.assertEqual(response.mimetype, "text/html")
                html = response.get_data(as_text=True)
                for marker in required:
                    self.assertIn(marker, html)
                for marker in absent:
                    self.assertNotIn(marker, html)

    def test_static_assets_have_usable_mime_types(self):
        css = ("style.css", "experience.css")
        modules = (
            "script.js", "lab-3d.js", "lab-camera.js", "christmas-scene.js", "tree-decorations.js",
            "experience.js", "experience-world.js", "experience-snow.js", "experience-effects.js", "experience-camera.js",
        )
        for file in css + modules:
            with self.subTest(file=file), self.client.get(f"/static/{file}") as response:
                self.assertEqual(response.status_code, 200)
                self.assertTrue(response.data)
                if file in css:
                    self.assertEqual(response.mimetype, "text/css")
                else:
                    self.assertIn(response.mimetype, ("text/javascript", "application/javascript"))

    def test_browser_favicon_is_an_ico_file(self):
        with self.client.get("/favicon.ico") as response:
            self.assertEqual(response.status_code, 200)
            self.assertEqual(response.mimetype, "image/vnd.microsoft.icon")
            self.assertEqual(response.data[:4], b"\x00\x00\x01\x00")
            self.assertGreater(int.from_bytes(response.data[4:6], "little"), 0)


if __name__ == "__main__":
    unittest.main()
