# Roadside assistance example for Vapi Frames

This static frame uses the browser SDK provided by the Frames host. The app owns the form, loading screens, garage selection, and receipt. There is no build step or runtime dependency.

## Import into Frames

1. Select the GitHub source and enter `https://github.com/TimKrieg01/rsa-example-frame` using branch `main` and the repository root.
2. Configure the actions below using an HTTPS Avenford deployment that runs the webhook handlers. Set `FRAMES_WEBHOOK_SECRET` on Avenford to match the secret Frames uses to sign its outgoing webhooks.
3. Use frame ID `rsa-example-frame` and sync and publish the frame. The Frames host supplies a referrer-restricted Google Maps browser key and handles the browser location permission request.
4. Open a session with the Frames tool. Choose **Get my location**, or search for **Alexanderplatz, Berlin** to see demo garages. Use fictional names for testing.

The browser key belongs in the Frames runtime's `FRAMES_GOOGLE_MAPS_BROWSER_KEY` environment variable. Enable Maps JavaScript API and Places API (New) for the key and restrict websites to the Frames HTTPS origin.

| Action ID | Avenford webhook path | Completion |
|---|---|---|
| `findGarages` | `/api/frames/webhooks/garage-lookup` | Keep open (`open`) |
| `garageSelection` | `/api/frames/webhooks/garage-selection` | Complete on success (`close`) |

## Payloads

The app sends the first action through `window.frames.send({ action, data })`.

```json
{
  "action": "findGarages",
  "data": {
    "firstName": "Alex",
    "lastName": "Sample",
    "passengerCount": 2,
    "latitude": 52.52,
    "longitude": 13.405
  }
}
```

Frames sends a signed `frame.submission` webhook. Avenford responds with `{"outcome":"continue","data":{"garages":[...]}}`. Each garage has `id`, `name`, `address`, and `distanceKm`. The app uses that data to show the selection screen. An empty list allows the caller to update the inputs.

The second SDK call sends `garageSelection` with the same five inputs and the chosen `garageId`. Avenford responds with `{"outcome":"complete","data":{"garage":{...},"message":"..."}}`. The app shows the receipt after Frames returns `sessionStatus: "completed"`. The demo records the selection in the Frames session result and does not book a garage.

Opening `index.html` directly displays the form. A Frames session is required to send either action.
