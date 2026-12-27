# Project architecture

## Data paths

### ESP32 USB

1. The sketch in `firmware/AIAdaptiveMultisensorESP32/` sends newline-delimited readings.
2. `js/sensors/serial.js` reads the port and `js/sensors/decoder.js` parses and calibrates the fields.
3. `js/core/monitor.js` maintains the session history. `js/algorithms/adaptive.js` evaluates each sample.
4. `js/core/app.js`, `js/core/graphics.js` and `js/algorithms/studio.js` display readings, trends and calculation details.

### n8n

1. `js/automation/automation.js` sends the selected sensor name to the configured webhook while sync is running.
2. The workflow in `n8n/workflows/` validates the name, reads the configured source and formats the response.
3. The dashboard displays the returned value, unit, type and timestamp in a custom sensor card.

Custom n8n readings stay separate from the built-in water-level fusion model. The workflow source is in `n8n/code/`. The tool in `tools/build-n8n-workflow.mjs` builds the workflow JSON.

## Built-in algorithm

The sample evaluator in `js/algorithms/adaptive.js` performs these steps.

1. Apply the active profile and check each enabled input against its expected range.
2. Compare ultrasonic and float heights with the configured tolerance. Use the contact state as a threshold check when available.
3. Flag disagreement or possible stuck readings. Exclude unsupported height inputs from the estimate.
4. Filter accepted numeric inputs and normalize height weights. Rapid changes and threshold crossings can bypass smoothing.
5. Return a level estimate when supported, a reliability score, a decision and a frozen calculation trace.

Temperature and rain provide context. They do not contribute to the fused height. The reliability score is a prototype heuristic that requires field validation.

## Configuration and interfaces

Reservoir dimensions and profiles are managed in `js/core/workspace.js` and `js/algorithms/library.js`. USB calibration is handled by `js/sensors/device.js`. Browser storage holds settings and attachments. USB and n8n readings are session data.

The initial sensor definitions and reservoir defaults live in `js/config/`. Demo scenarios and sample generation live in `js/simulation/simulator.js`.

The n8n response contract is in `n8n/sensor-reading.schema.json`. Example payloads are in `n8n/examples/`. Tests in `tests/` cover algorithm scenarios, serial decoding, response handling and workflow structure.
