# AI Adaptive Multisensor Platform · Connect the ESP32 over USB

This sketch is for a classic ESP32 DevKit using the EDI project’s five possible inputs. It sends a line of JSON every two seconds at **115200 baud**. There is no simulated input, Wi-Fi connection or actuator control. If your board already has a working sketch, check its serial output first. Uploading this sketch replaces the program on the board.

## 1. Check the wiring and select your sensors

Disconnect power before changing wires. Keep the electronics dry. The ESP32 expects 3.3 V logic. Protect every ESP32 input from 5 V signals, including ultrasonic ECHO, with appropriate level conversion. Check module supply and output levels, share signal ground and use the GPIO labels printed on your board. See [Espressif’s GPIO voltage limits](https://docs.espressif.com/projects/esp-faq/en/latest/hardware-related/hardware-design.html#what-is-the-voltage-tolerance-of-gpios-of-esp-chips).

Open `AIAdaptiveMultisensorESP32/AIAdaptiveMultisensorESP32.ino`. At the top, set the switch for each connected sensor to `1` and every unused switch to `0`. Only the ultrasonic sensor is enabled in the supplied file.

| Channel | Switch | GPIO | Field sent before calibration |
|---|---|---|---|
| JSN-SR04T in trigger and echo mode | `ENABLE_ULTRASONIC` | TRIG 18, ECHO 19 | `distance_cm` |
| B10K with float arm | `ENABLE_FLOAT` | Wiper 34 or 32 | `float_adc` |
| E-186 water contact | `ENABLE_CONTACT` | Analog SIG 32 or 34 | `contact_adc` |
| Rain sensor | `ENABLE_RAIN` | Analog AO 35 | `rain_adc` |
| One externally powered DS18B20 | `ENABLE_DS18B20` | DQ 4 | `temp_c` |

**Check the float and contact pins.** The EDI channel list and checked circuit drawing swap these two connections. Match the switch to the physical wiring.

| `USE_CHECKED_CIRCUIT` | Float wiper | Contact signal | Matches |
|---|---|---|---|
| `0` | GPIO34 | GPIO32 | EDI channel list |
| `1` | GPIO32 | GPIO34 | ESP32-Water-Monitor-Checked.ckt |

Use the analog output of each analog module. The sketch returns the median of seven [12-bit ADC samples](https://docs.espressif.com/projects/arduino-esp32/en/latest/api/adc.html). An unplugged analog wire can produce plausible numbers. Software alone cannot prove the sensor is attached. GPIO34 and GPIO35 have no internal pull resistors on this [ESP32](https://docs.espressif.com/projects/esp-idf/en/stable/esp32/api-reference/peripherals/gpio.html). Disable unused channels and verify that each connected input responds to its own stimulus.

**Ultrasonic mounting.** Use pulse mode. The sketch accepts distances from 25 to 450 cm by default, following the [JSN-SR04T manual](https://docs.creasol.it/jsn-sr04t-en.pdf). Check the revision on your board before changing `MIN_ECHO_CM` or `MAX_ECHO_CM`. Keep the sensor face above the highest possible water surface by more than the minimum distance. With the default limits and a 30 cm water depth, mount the face more than 55 cm above the bottom. Confirm at different water heights that the return is from the surface. A small tank may reflect sound from the rim or walls.

**Optional temperature probe.** For a three-wire DS18B20, use 3.3 V power and a 4.7 kΩ pull-up from DQ to 3.3 V. Confirm the wire identities from the probe’s datasheet. Enable `ENABLE_DS18B20` and install [DallasTemperature and OneWire](https://github.com/milesburton/Arduino-Temperature-Control-Library) from Arduino IDE’s Library Manager. The sketch sends `null` for a disconnected probe and for exactly 85 °C, which is also the [DS18B20 power-on register value](https://www.analog.com/media/en/technical-documentation/data-sheets/ds18b20.pdf). A genuine reading of exactly 85 °C will also be omitted. See [Analog Devices’ pull-up guidance](https://support.analog.com/en-US/knowledgebase/article/000094969).

## 2. Find the port and check the stream

1. Use a USB **data** cable. Open Windows Device Manager and expand **Ports (COM & LPT)**. Unplug the board and reconnect it. The port that disappears and returns is the one to select. Ignore Bluetooth ports that remain present. If no new port appears, try a known data cable and check the USB bridge driver using [Espressif’s serial connection guide](https://docs.espressif.com/projects/esp-idf/en/stable/esp32/get-started/establish-serial-connection.html).
2. In Arduino IDE, install [Espressif’s ESP32 board support](https://docs.espressif.com/projects/arduino-esp32/en/latest/installing.html), choose the matching board and COM port, verify the sketch and upload it. Keep the sketch file inside the matching `AIAdaptiveMultisensorESP32` folder.
3. Open Serial Monitor at **115200 baud**. Check that one JSON line arrives roughly every two seconds. An unavailable reading is `null`. With the default switch settings, only `distance_cm` should have a value when the sensor sees a valid target.
4. Close Serial Monitor so the browser can access the port. Open AI Adaptive Multisensor Platform in desktop Chrome or Edge, select your system and choose USB serial input. Select the same port. Use the USB view or Serial Monitor for calibration, one at a time.

## 3. Calibrate using your own measurements

Set the system’s depth and contact threshold to match the tank. The sketch leaves calibration constants at `-1` so AI Adaptive Multisensor Platform can receive the raw fields. You can perform conversion in the dashboard or enter your values in the sketch and upload again. Apply the physical conversion once.

| Channel | What to measure | Firmware calibration if desired |
|---|---|---|
| Ultrasonic | Measure the sensor face to the bottom of the empty tank, then the intended full water depth from the bottom. Compare the empty distance with the live echo. | Set `EMPTY_DISTANCE_CM` and `DEPTH_CM`. The sketch subtracts the current distance from the empty distance to obtain `ultrasonic_cm`. |
| Float | Record stable wiper counts with the arm at the empty and full marks. Check the estimate against a ruler at the midpoint. | Set `FLOAT_EMPTY_ADC`, `FLOAT_FULL_ADC` and `DEPTH_CM`. The two-point estimate for `float_cm` assumes an approximately linear mechanism. |
| Contact | Record the sensor dry and then at the wet threshold. | Set `CONTACT_DRY_ADC` and `CONTACT_WET_ADC`. The field `contact` becomes true when wet. |
| Rain | Record the plate dry and again when wet. | Set `RAIN_DRY_ADC` and `RAIN_WET_ADC`. The field `rain` reports surface wetness. |

Both ADC directions work. The sketch rejects endpoints less than 32 counts apart. For contact and rain, the sketch maps the dry endpoint to 0 and wet to 1. It reports dry from −0.20 through 0.35, wet from 0.65 through 1.20 and `null` elsewhere. These are adjustable prototype settings. Compare the result with real wet and dry trials.

**Final check.** Raise and lower the water slowly. Check that the ultrasonic distance decreases as the float height increases, and that the contact state changes near the marked threshold. Verify that data stops when the cable is disconnected. Treat this as an experimental monitor. The inferred levels and fault decisions require validation on your own equipment.
