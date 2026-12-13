"""Offline checks for the React Native settings plugin shared by both Android builds."""

import hashlib
import os
import re
import subprocess
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
WRAPPER = ROOT / 'scripts/mobile_release/android-gradle.sh'


class AndroidGradleTest(unittest.TestCase):
    def test_qualification_and_unsigned_release_use_the_same_wrapper(self):
        workflow = (ROOT / '.github/workflows/operator-native.yml').read_text()
        build = (ROOT / 'scripts/mobile_release/build.sh').read_text()
        self.assertIn('scripts/mobile_release/android-gradle.sh" ./gradlew --no-daemon assembleRelease', workflow)
        self.assertIn('scripts/mobile_release/android-gradle.sh" android/gradlew -p android', build)
        self.assertIn('--init-script "$work/unsigned.gradle"', build)

    def test_corrupt_plugin_stops_before_gradle_and_valid_files_preserve_arguments(self):
        source = WRAPPER.read_text()
        with tempfile.TemporaryDirectory(prefix="logistics android ") as directory:
            root = Path(directory)
            curl = root / "curl"
            curl.write_text("""#!/bin/bash
set -eu
while [[ "$1" != "--output" ]]; do shift; done
[[ "$3" == https://plugins.gradle.org/m2/* ]]
printf fixture > "$2"
""")
            curl.chmod(0o700)
            gradle = root / "test gradlew"
            gradle.write_text("""set -eu
[[ "$1" == --init-script && -s "$2" ]]
grep -q 'node_modules/@react-native/gradle-plugin' "$2"
[[ $(find "$ONESA_LOGISTICS_FOOJAY_REPOSITORY" -type f | wc -l) -eq 4 ]]
shift 2
[[ "$1" == --init-script && "$2" == 'unsigned release.gradle' && "$3" == ':app:bundleRelease' ]]
touch invoked
""")
            env = {"PATH": directory + os.pathsep + os.defpath, "RUNNER_TEMP": directory}
            script = root / "verify.sh"
            command = ["bash", str(script), str(gradle), "--init-script", "unsigned release.gradle", ":app:bundleRelease"]
            script.write_text(source)
            failure = subprocess.run(command, cwd=root, env=env, capture_output=True, text=True, timeout=10)
            self.assertNotEqual(failure.returncode, 0)
            self.assertIn("checksum mismatch", failure.stderr)
            self.assertFalse((root / "invoked").exists())
            self.assertFalse(list(root.glob("onesa-logistics-foojay.*")))

            # Change only this disposable script to match the synthetic responses.
            synthetic, count = re.subn(r"\b[0-9a-f]{64}\b", hashlib.sha256(b"fixture").hexdigest(), source)
            self.assertEqual(count, 4)
            script.write_text(synthetic)
            subprocess.run(command, cwd=root, env=env, check=True, timeout=10)
            self.assertTrue((root / "invoked").exists())
            self.assertFalse(list(root.glob("onesa-logistics-foojay.*")))
