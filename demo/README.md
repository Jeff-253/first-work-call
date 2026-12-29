# Browser practice

Open index.html directly or serve just that file at a dedicated static HTTPS path. No server runtime, API keys, microphone or network calls are needed for the exercise. The video and source links open external sites on request. The separate phone service handles real-time interruption. This page never opens that line.

## Rebuild

From the repository root with Node 22 and npm dependencies installed, run `node demo/build.mjs`. The script uses esbuild from the npm dependency tree and bundles CallSession, the classifier, schedule and coaching into the page. Regenerate after changing dialogue code. The template page.html alone will not run.

## Smoke test

1. Pick the help request, ask to change Saturday, and propose Sunday 1 PM to 9 PM instead of 10 AM. Verify the status remains proposed until “Yes, please.” End with “Goodbye.” Check the Sunday hours in the recap.
2. Restart. Type “Sunday 1 PM to 9 PM” and then “Goodbye” without confirmation. Saturday must remain unchanged.
3. Reset and try “Sunday 9 AM to 5 PM.” The unavailable shift must not appear as confirmed.
4. Check the guide, video link and narrow mobile view. A host that blocks inline scripts or styles needs matching CSP hashes on this path. Do not relax global policies. Verify the greeting and a reply in a browser after deployment.
