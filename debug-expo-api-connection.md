[OPEN] Expo API connection debug session

- Session ID: `expo-api-connection`
- Symptom: frontend requests still go to `http://192.168.1.104:8000/...` and fail with `ERR_CONNECTION_REFUSED` even after `.env` was updated to `http://192.168.1.128:8000`.
- Expected: frontend should request the backend on the current reachable LAN IP and receive JSON responses.

## Hypotheses

1. Expo/Metro is still serving a stale bundle that was built before the `.env` change, so the app still uses the old API base URL.
2. Another config source or hardcoded fallback is overriding `.env` and still resolves the API host to `192.168.1.104`.
3. The backend is running only on `127.0.0.1` instead of `0.0.0.0`, so even the correct LAN IP would be refused.
4. The laptop LAN IP changed between runs, and the frontend plus backend are currently pointed at different addresses.
5. Firewall or network isolation is blocking port `8000` on the laptop, causing refusal from the device/browser.

## Evidence Plan

- Inspect all frontend API base URL sources and runtime resolution paths.
- Verify the current machine IP and whether port `8000` is listening on LAN interfaces.
- Add minimal instrumentation to report the resolved API base URL at runtime.
- Reproduce and compare pre-fix versus post-fix behavior.
