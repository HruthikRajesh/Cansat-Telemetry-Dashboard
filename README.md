# CanSat Ground Control Software

A beginner-friendly single-page CanSat Ground Control Station dashboard built with plain HTML, CSS, and JavaScript.

## Files

- `index.html` - dashboard layout and CDN links
- `style.css` - dark aerospace-style responsive UI
- `script.js` - telemetry simulation, serial input, charts, map, video, commands, and exports
- `CanSatTelemetrySimulator/CanSatTelemetrySimulator.ino` - Arduino serial telemetry simulator

## How to Run

For the static dashboard and dummy telemetry, open `index.html` in a browser.

For camera and Web Serial testing, run the folder from `localhost` because browser security can block those APIs from a direct file URL.

One simple option:

```bash
python -m http.server 8000
```

Then open:

```text
http://localhost:8000
```

Use Chrome or Edge for Web Serial.

## Testing Dummy Telemetry

1. Open the dashboard.
2. Click `Start Telemetry`.
3. Confirm telemetry cards, error code, graphs, map, orientation, and telemetry log update once per second.
4. Click `Stop Telemetry` to pause the simulation.
5. Click `Reset Packet` to clear telemetry logs, graph data, map path, and packet count.

## Testing Web Serial

1. Upload `CanSatTelemetrySimulator/CanSatTelemetrySimulator.ino` to an Arduino-compatible board.
2. Confirm the Arduino Serial Monitor prints one packet per line at `9600` baud.
3. Close the Arduino Serial Monitor so the browser can access the port.
4. Open the dashboard from `localhost` in Chrome or Edge.
5. Click `Connect Serial` and choose the board.
6. Confirm serial packets update the same dashboard pipeline used by dummy telemetry.

Expected packet format:

```text
PACKET_ID,TIME,ALTITUDE,PRESSURE,TEMPERATURE,DESCENT_RATE,VOLTAGE,LATITUDE,LONGITUDE,GPS_STATUS,ROLL,PITCH,YAW,PAYLOAD_SEPARATED,PARACHUTE_STATUS
```

## Mission Commands

- `Sync PC Time` updates the displayed mission time and sends `SYNC_TIME` if serial writing is available.
- `Reset Packet` clears packet count, logs, graph data, map path, and display values.
- `Manual Separation` marks separation as commanded in dummy telemetry and sends `MANUAL_SEPARATION` if available.
- `Emergency Parachute` marks parachute deployment as commanded in dummy telemetry and sends `EMERGENCY_PARACHUTE` if available.
- `Redundant Activation` records redundant activation and sends `REDUNDANT_ACTIVATION` if available.

## Exports

- `Export CSV` downloads `cansat_telemetry_log.csv` with all telemetry packet fields.
- `Export Graph` downloads the altitude chart as a PNG image.

## Browser Features Used

- Chart.js CDN for real-time graphs
- Leaflet.js and OpenStreetMap for GPS tracking
- MediaDevices API for local camera preview
- Web Serial API for USB serial telemetry
- Blob API for CSV export
