# AI Adaptive Multisensor Platform

A reservoir monitoring dashboard with ESP32 USB input, adaptive sensor analysis, algorithm profiles and an n8n sensor workspace.

## Open the dashboard

Open `index.html` in desktop Chrome or Edge. The files in this folder must stay together. No package installation or sign-in is required for the local dashboard.

In VS Code, open this folder using **File → Open Folder**. To create a single-file copy, install Node.js 20 or newer and run

```sh
npm run build
npm run validate
npm test
```

The standalone copy is written to `dist/AI-Adaptive-Multisensor-Platform.html`. Build and test tasks are also available in VS Code.

## Folder layout

| Location | Purpose |
| --- | --- |
| `index.html` | Dashboard entry point and script loading order |
| `assets/icons/` | Platform mark |
| `assets/fonts/` | Dashboard font |
| `styles/` | Dashboard, algorithms, USB, reservoir and automation styles |
| `js/core/` | Navigation, workspace, chart drawing and sample handling |
| `js/config/` | Default reservoir settings and built-in sensor catalog |
| `js/simulation/` | Demo scenarios and simulated sample generation |
| `js/sensors/` | Serial decoding, USB connection and calibration |
| `js/algorithms/` | Adaptive filtering, decision inspection and profile management |
| `js/automation/` | n8n connection and custom sensor cards |
| `js/firmware/` | Sketch download controls and embedded sketch data |
| `js/reservoirs/` | Reservoir landing page |
| `firmware/` | ESP32 Arduino sketch |
| `n8n/workflows/` | Importable reservoir sensor workflow |
| `n8n/code/` | JavaScript for the workflow Code nodes |
| `n8n/examples/` | Example request and response payloads |
| `n8n/sensor-reading.schema.json` | Sensor response contract |
| `docs/` | Architecture, wiring and n8n integration guides |
| `licenses/` | Font and icon licenses |
| `tools/` | Dashboard and workflow builds, plus artifact validation |
| `tests/` | Algorithm, decoder, automation and workflow tests |
| `.vscode/` | Build and test tasks |

## Connect sensors

Open a reservoir, select **ESP32 USB**, choose the baud rate and connect the board. See [the wiring guide](docs/Sketch-guide.md) before changing wiring or uploading firmware.

For n8n, open **Adaptive sensors → Open n8n workspace**. Add the sensor name, save the webhook URL and start sync when the workflow is ready. See [the n8n guide](docs/n8n-integration.md) for the request and response format.

Import `n8n/workflows/reservoir-sensor-reading.json` into n8n to start from the included workflow. Configure the **Read sensor source** node for your actual data source. The template is inactive and its source URL is a placeholder.

Read [the architecture guide](docs/architecture.md) for the data flow, algorithm steps and source locations.

Reservoir settings, profiles and attachments are stored in the browser. Moving the dashboard to a different file location or browser may create a separate storage area. USB readings and n8n readings are session data. Export readings before closing the session if needed.

## Build and maintenance

The source uses plain browser scripts and styles. Keep the script order in `index.html` when adding files. The build embeds the assets and regenerates `js/firmware/sketch-data.js` from the sketch and wiring guide.

For GitHub, initialize a repository in VS Code, review and commit the files, then select **Publish to GitHub**. The generated `dist/` folder is ignored by Git.

The dashboard is a research prototype. Validate sensor calibration and decision thresholds with the physical equipment before relying on its readings.
