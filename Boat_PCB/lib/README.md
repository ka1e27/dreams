# `Boat_PCB/lib` — shared KiCad library

Self-contained symbol + footprint library for the V3 boards, so a fresh clone resolves every part with
no per-machine library setup. Assembled 2026-08-04 against **KiCad 10.0.5**.

- `dreams_v3.kicad_sym` — **72 symbols**
- `dreams_v3.pretty/` — **68 footprints**
- `dreams_v3.3dshapes/` — 6 STEP models: 2 from SnapEDA and 4 simple stand-ins (three Pololu modules
  and the fuse holder)

The carrier (`../Boat_PCB_V3/`), the pod (`../Pod_PCB_V3/`) and the V3.1 starter carrier
(`../Boat_PCB_V3_1/`) all use it: each board's lib tables point here through `${KIPRJMOD}/../lib/`.
It lived in `Boat_PCB_V3/lib/` until 2026-10-14.

## Board review (2026-12-24)

- **`Pololu_D36V6F5` was mirrored, and it is fixed.** The footprint is for the module lying parts-up
  over the board, but its pads ran SHDN, VIN, GND, VOUT in the parts-down order, so a module fitted
  the natural way got the pack on its GND pin. Pads now follow Pololu's drawing (parts side up, pins
  along the top edge, left to right): 4 VOUT, 3 GND (square), 2 VIN, 1 SHDN. **A board made
  from files older than this needs that module mounted parts side down.** The STEP stand-in was
  mirrored to match. No board uses the module any more: the two converters below replaced it.
- **Two converters shaped like a 7805,** symbols and stock KiCad footprints. All three pins are in one
  row, and the body stands upright on them.
  - `RECOM_R-78HB15-0.5` on `Converter_DCDC_RECOM_R-78HB-0.5_THT` (V3.1's U2, the carrier's U15): 1
    +Vin, 2 GND, 3 +Vout. 20 to 72 V in, 15 V 0.5 A out. **At most 100 µF may hang straight on its
    output;** more goes behind a diode.
  - `Murata_OKI-78SR-5` on `Converter_DCDC_Murata_OKI-78SR_Vertical` (the pod's U1): the same pin
    order. 7 to 36 V in, 5 V 1.5 A out. The pack would destroy it.
- **`Fuseholder_Littelfuse_Nano2_154x`** from stock, for V3.1's F1: a surface-mount holder whose fuse
  (451, 452, 453 or 454 series) pulls out. KiCad has no 3D model for it, so it has a stand-in.
- **The XT60 footprints have 4.8 mm holes** in the same 6.0 mm pads (`AMASS_XT60-M` and `-F`).
  KiCad's have 4.5 mm. The pin half's solder cups are 4.2 mm wide in the maker's updated drawing
  ([on DigiKey's forum](https://forum.digikey.com/t/sparkfun-10474-xt60/66672.md)) and about 4.4 mm
  scaled from SparkFun's older one, a little closer together than the holes. A plated hole can also
  come out 0.1 mm small, so 4.5 mm was too tight to count on.
- **`THVD2410D` also serves the SN65HVD1780DR** that the boards use now: same pins, same SO-8
  footprint. The shunts keep the footprint `R_Shunt_Vishay_WSK2512_6332Metric_T1.19mm`, and a
  two-ended WSLF2512 fits it, with each end on one big and one small pad.
- **Five-pin tether plug:** `Conn_PodTether_1x05` on `JST_XH_B5B-XH-A_1x05_P2.50mm_Vertical`. Pins 1-4
  match the pod's four wire pads (`Conn_PodTether_1x04`); pin 5 is the cable shield. A smaller JST-XH
  plug can still be pushed into it, and pin 2 is 15 V, so mark the socket and its plug.
- **The A4988 footprint's holes were too small.** `Pololu_Breakout-16_15.2x20.3mm` came from stock
  with 0.8 mm holes, and a 0.64 mm square pin is 0.905 mm across its corners. They're 1.0 mm in 1.7
  mm pads now.
- **Four more stock footprints:** `Fuse_1206_3216Metric_Pad1.42x1.75mm_HandSolder` (every resettable
  fuse on both carriers), and `R_0805_2012Metric_Pad1.20x1.40mm_HandSolder`,
  `C_0805_2012Metric_Pad1.18x1.45mm_HandSolder` and `C_1206_3216Metric_Pad1.33x1.80mm_HandSolder` for
  the carrier's winch switch.
- **`D`, a plain diode,** for the carrier's D2 and D15 (1N4148W on `D_SOD-123`): pin 1 is the
  cathode, pin 2 the anode.
- **`BC846B` and `BC856B`,** an NPN and a PNP on `SOT-23`, for the guard on the carrier's winch switch
  (Q6, Q7): pin 1 is the base, 2 the emitter, 3 the collector.
- **Pod I2C pads:** `Conn_I2C_1x04` and `Conn_I2C_IO_1x05` on `SolderWire_1x04/1x05_P2.54mm_D1.0mm`,
  GND first like every pod group.
- **Drawing symbols for the big parts:** `RaspberryPi_Pico_V31`, `RaspberryPi_Pico_CarrierA`,
  `RaspberryPi_Pico_CarrierB`, `TCA9548APWR_Carrier` and `XIAO_ESP32_S3_Pod` are the same parts with
  their pins grouped by what they do on that board, so the schematics can use straight wires. Pin
  numbers are the module's own. A board that uses a pin differently should get its own copy.
- **`Conn_12S_Tap_1x02` is `Conn_PackTap_1x02`** now: the packs are 10S.
- **In the library but on no board:** `AP2112K-3.3`, `NUP2105L`, `Pololu_D36V6F5`, `Jumper_2_Open`,
  `Conn_Aux_1x03`, and the BMP390, Teensy and plain `RaspberryPi_Pico`, `TCA9548APWR` and
  `XIAO_ESP32_S3` symbols. They stay so older revisions still open.
- Connector symbols were redrawn the same size with their pins on the wire side.

## Rev E: two Picos on the V3 carrier (2026-10-13)

- **`RaspberryPi_Pico` pin 3 (GND) is `power_in` now**, not `power_out`. Two Picos on one GND net
  were a power-output conflict. A module's ground isn't a supply anyway. A board that relies on the
  Pico to drive GND in ERC now needs a `PWR_FLAG` on GND: the V3.1 schematic got one (`#FLG03`).
- **`Teensy4.1` / `Teensy41` are unused** since the carrier dropped the Teensy. They stay in the
  library (and their STEP model in `dreams_v3.3dshapes/`) so older revisions still open.
- The carrier uses the V3.1 parts it needed: `RaspberryPi_Pico` + `RaspberryPi_Pico_Socketed_THT`
  ×2, `D_Schottky` (`D_SOD-123`) ×2 and `SW_Push` (`SW_PUSH_6mm`) ×2.

## V3.1 starter carrier additions (2026-10-10)

- **Flattened from stock:**
  - symbols: `RaspberryPi_Pico` (from `MCU_Module`, footprint retargeted, AGND made passive so pin 3
    is the only GND power output), `SW_Push` and `Fuse`;
  - footprints: `RaspberryPi_Pico_Common_THT`, `JST_SH_SM04B-SRSS-TB` (Qwiic), 1×3 and 2×7 pin
    headers, `SW_PUSH_6mm` and `Fuse_Littelfuse_372_D8.50mm` (TR5).
- **New footprint, `RaspberryPi_Pico_Socketed_THT`:** the common THT footprint with the courtyard
  cut down to the two 1×20 socket rows and the USB end, so flat parts can sit under a socketed Pico.
  Keep them under about 7 mm tall (8.5 mm sockets). The Pico W antenna keep-out is unchanged. The
  micro-USB receptacle outline is on F.Fab only, so pads can sit under it. Its 3D view shows the stock
  8.5 mm pin sockets with a Pico H seated in them.
- **New symbols:**
  - `Conn_Qwiic_1x04`: 1 GND, 2 3V3, 3 SDA, 4 SCL, the SparkFun / Adafruit order.
  - `Conn_RC_1x04`: 1 GND, 2 5V, 3 RX into the board, 4 TX out of it.
  - `Conn_ESC_1x03`: 1 signal, 2 not connected so an ESC's BEC can't back-feed, 3 GND.
  - `Conn_PicoLink_2x07`: the 2nd-Pico header.
  - `Conn_GY-SHT41_1x04`: the GY-SHT41-D SHT41 module (Teyleten Robot): 1 VIN, 2 GND, 3 SCL, 4 SDA.
- **New footprint, `SHT41_Module_GY-SHT41-D_1x04_P2.54mm`:** the 13.2 × 10.4 mm module on its 4-pin header,
  pins down one short edge. The V3.1 board puts it on the bottom side, hanging sensor-side down. The hole
  and sensor marks on the fab layer are estimates from product photos.
- `Pololu_D36V50F5`'s pin-name texts are keep-upright. At 270° that flips them onto the pads, so the
  V3.1 board turns keep-upright off on its own copy; the library is unchanged.

See [`../../../docs/v3/V3_DESIGN_BRIEF.md`](../../../docs/v3/V3_DESIGN_BRIEF.md) for the decisions,
the current budget and the layout traps found the hard way on the first attempt.

⚠ **The contents table below is as-assembled on 2026-08-04 and has drifted** (the counts above are
current). The library has since
lost the `TJA1051T` and `Conn_JST_XH_*` symbols (they resolve from stock KiCad now) and gained
`Crystal`, `MountingHole` and `Polyfuse`. The per-part warnings under "Read these before laying
out" are all still current — those are the part worth keeping.

## Rev C changes (2026-09-24)

- **`Pololu_D36V50F5` was redrawn** from Pololu's drill guide (`reg24d-drill.dxf`) and its labelled
  top-view photo. The old footprint had the lone third M2 hole at the VOUT end (Pololu puts it at
  the EN/PG end) and its header rows 0.48 mm off the hole line. Mounted the natural way, with all
  three screws, that reversed the pinout end-for-end: VIN and VRP landed on GND and the pack drove
  backwards through the regulator. The footprint is a top view. The carrier had it flipped onto B.Cu
  for an underside module fitted components-away until 2026-10-15; it's on the top side now,
  unflipped, module coil side up. The module has parts on both faces, so "components up" doesn't
  settle it: the coil faces away from the board, and the printed pin names face it.
- **`Conn_XT60_M18` pin numbering follows the XT60 convention:** pin 1 is the notched (chamfered)
  end, which is negative, and pin 2 is the flat end, which is positive. The molded + sits at the flat
  end. The old symbol had + on pin 1, which put + on the notched end of KiCad's AMASS footprints.
  J16, the switched winch output, is now an XT60-F (female).
- **Added from the stock KiCad libraries:**
  - symbols: `D_Zener`, `LED`, `TestPoint`, `Jumper_2_Open`, `74AHCT1G125` (flattened from
    `74LVC1G125`), and a `D_Dual_CommonAnode_KKA` with pins 1/2 as cathodes and 3 as the anode
    (the PESD5V0S2BT pinout);
  - footprints: `D_SMB`, `D_DO-35`, `LED_D3.0mm`, `SOT-23-5`, a vertical DIN0207 resistor (no longer
    used: rev D lays every resistor flat), `CP_Radial_D8.0mm`, `JST_VH_B2P-VH`, a 1×2 pin header,
    `AMASS_XT60-F`, and a Keystone test point. The test points are bare holes for a meter probe, so
    it has no 3D model and stays off the parts list.
- **Pod tether on RS-485 (2026-09-25):**
  - `THVD2410D` was flattened from stock `Interface_UART:LTC2850xS8`, which has the same D-package
    pinout: 1 R, 2 ~RE, 3 DE, 4 D, 5 GND, 6 A, 7 B, 8 VCC.
  - `NUP2105L` (24 V dual bidirectional TVS) comes from stock `Power_Protection`, retargeted to
    `dreams_v3:SOT-23`.
  - `Conn_PodTether_1x04` pins are now GND / VPACK / A / B. Pin 2 carried the pack voltage then;
    it's 15 V since the boards moved to a 10S pack.
- **Pod parts (2026-09-25):**
  - Flattened from stock: `ADS1115IDGS` (the existing `MSOP-10_3x3mm_P0.5mm` footprint) and
    `AP2112K-3.3`.
  - New: `Pololu_D36V6F5`, a symbol plus a footprint. Its pads were mirrored until 2026-12-24 (see the
    board review above); size and pin order now come from Pololu's dimension drawing.
  - `Conn_Gravity_1x03`: the DFRobot sensor cable. Pin order is GND, VCC, signal; **check it against
    the cable before soldering.**
  - `Conn_DS18B20_1x03`, `Conn_Aux_1x03` and `Conn_Switch_1x02`.
  - Footprint `JST_PH_B3B-PH-K_1x03_P2.00mm_Vertical` (no longer used: the pod went to wire pads).
- **Pod wire pads (2026-09-26):**
  - `SolderWire_1x02/1x03/1x04_P2.54mm_D1.0mm`: pads only, for wires soldered straight in (22-28 AWG).
    Pad 1 is square and is GND on every pod group. No 3D model, since there is no part.
  - `CP_Radial_D6.3mm_P2.50mm` from stock, for the pod's 47 µF 50 V input can.
  - `D_Schottky`'s description no longer mentions the old 5 V tether.
- **Silkscreen fixes, kept in the library so the board copies still match it:**
  - `Pololu_D36V50F5` pin labels are 1.0 mm / 0.15 mm, the board's minimum text size (they were 0.8 mm).
  - `RaspberryPi_5_GPIO_Socket_2x20`: the `PIN1` text moved to F.Fab, because it landed on neighbouring
    pads. The square pad 1 still marks pin 1.
  - `D_DO-35`: the silk `K` is gone. The cathode band marks polarity, and the letter collided with J14.
- **`RaspberryPi_5_GPIO_Socket_2x20` mounting holes are 2.7 mm** (2026-11-04), the Pi 5's own size
  (M2.5); they were 3.2 mm. Same positions, 49 × 58 mm apart. Both the carrier (J12) and V3.1 (J2)
  carry the new size.

Registered via each project's own `sym-lib-table` / `fp-lib-table` (beside its `.kicad_pro`), using
`${KIPRJMOD}`-relative paths so the library travels with the repo.

**Validation performed:** every symbol renders under `kicad-cli sym export svg` (11/11); every
footprint is in current KiCad 10 format via `kicad-cli fp upgrade`, parses, and has balanced
s-expressions; every symbol's Footprint property was checked to resolve to a file present in
`dreams_v3.pretty/`; every 3D model reference was checked to resolve.

## Contents

| Symbol | Pins | Footprint targeted | Source |
|---|---|---|---|
| `Teensy4.1` | 67 | `Teensy41` | XenGi (MIT) |
| `XIAO_ESP32_S3` | 14 | `MODULE_XIAO_ESP32_S3` | SnapEDA |
| `BNO085` | 28 | `LGA-28_5.2x3.8mm_P0.5mm` | symbol SnapEDA, footprint KiCad stock |
| `BMP390` | 8 | `BMP390` | SnapEDA — **breakout board, see below** |
| `BH1750FVI-TR` | 6 | `XDCR_BH1750FVI-TR` | SnapEDA |
| `ADXL375` | 14 | `LGA-14_3x5mm_P0.8mm_LayoutBorder1x6y` | derived from KiCad `ADXL343` |
| `TJA1051T` | 8 | `SOIC-8_3.9x4.9mm_P1.27mm` | KiCad stock |
| `TCA9548APWR` | 24 | `TSSOP-24_4.4x7.8mm_P0.65mm` | KiCad stock |
| `INA228` | (inherits) | `MSOP-10_3x3mm_P0.5mm` | KiCad stock |
| `INA226` | 10 | same | KiCad stock — **do not place, see below** |
| `SHT4x` | 4 | `Sensirion_DFN-4_1.5x1.5mm_P0.8mm_SHT4x_NoCentralPad` | KiCad stock |
| `Conn_JST_XH_1x06` | 6 | `JST_XH_B6B-XH-A_1x06_P2.50mm_Vertical` | KiCad stock, renamed |
| `Conn_JST_XH_1x04` | 4 | `JST_XH_B4B-XH-A_1x04_P2.50mm_Vertical` | KiCad stock, renamed |
| `Conn_JST_XH_1x03` | 3 | `JST_XH_B3B-XH-A_1x03_P2.50mm_Vertical` | KiCad stock, renamed |

The three connectors are `Connector_Generic:Conn_01x0N` renamed for clarity, each pre-assigned to its
JST-XH size: **1x06 = GPS** (M10-25Q on a cable), **1x04 = pod tether**, **1x03 = CAN stub**.

⚠ **Confirm the GPS connector pin count and order against your actual module.** 6-pin assumes
VCC/GND/TX/RX + SDA/SCL for the onboard QMC5883L compass. Changing size is a footprint swap only —
3/4/5/6/7-pin JST-XH are all in stock KiCad.

Also present, not targeted by any symbol: `D_SOD-123` (schottky), plus two alternates below.

## Read these before laying out

**`BMP390` is a BREAKOUT BOARD, not the bare chip.** No board uses it since carrier rev F (2026-10-14); the note stays for reuse. 8 through-hole pads on 2.54 mm pitch —
VIN · 3V0 · GND · SCL · SDO · SDA · CS · INT — body about 23.5 × 14 mm. SnapEDA labels its
Description "10-WFLGA", which is the *chip's* package and is misleading. **This part is not on the
stencil/hot-air list** that `V3_PCB_SESSION_CONTEXT.md` puts it on. If you switch to direct-solder
you need the bare **BMP390L** (the long-availability version, the one actually stocked) and a land
pattern from `bst-bmp390l-ds001.pdf` — nothing here covers the LGA-10.

**`INA226` — do not place.** It exists only because `INA228` inherits from it via `extends`;
deleting it breaks the INA228. INA226 is 36 V common-mode max, out of spec for the 63 V drive
domain — the documented reason V3 moved to the INA228.

**`ADXL375` pinout:** the symbol was derived from KiCad's `Sensor_Motion:ADXL343` (same 14-lead LGA
family). All 14 pins were checked against Analog Devices' datasheet on 2026-12-24 and match.

**`BNO085` — strap the interface pins deliberately.** V2 lost a long debugging arc to floating
MOSI/ADDR, CS, PS0 and PS1 on a BNO085 module: reads worked, the address ACKed, and every payload
write was refused. PS1=0/PS0=0 selects I²C; ADDR to GND gives 0x4A. Also verify pin 1 / orientation
against the datasheet.

**`BH1750FVI-TR` needs a clear optical path.** It is an ambient light sensor in a bare WSOF-6 — it
cannot be buried under an enclosure or conformal coating and still mean anything.

**INA228 package.** The carrier's two sit on `MSOP-10_3x3mm_P0.5mm`: TI's INA228AIDGS is a plain
VSSOP-10 with no thermal pad.

## Two parts have alternate footprints

**XIAO ESP32-S3** — the symbol targets SnapEDA's `MODULE_XIAO_ESP32_S3` (14 THT pads, 2.54 mm, matched
to the symbol's own numbering). `SeeedStudio_XIAO_ESP32S3` from fabcloud is also present: 39 pads,
**dual-mount** (a THT and an SMD pad per pin), so it supports surface-mounting the module flush as
well as a header. Switch to it if you want the flush option — the extra pads share nets with their
THT twins.

**BNO085** — the symbol targets KiCad's KLC-reviewed `LGA-28_5.2x3.8mm_P0.5mm`. SnapEDA's `IC_BNO085`
is also present and was verified equivalent: identical topology (LEFT 2–5, RIGHT 16–19, TOP 1/28–20,
BOTTOM 6–15), identical numbering, same pin-1 position, same 0.5 mm pitch. KiCad's pads are about
0.1 mm longer, giving more fillet to form and inspect under hot air, which is why it is the default.

## Provenance and licensing

| Item | Source | License |
|---|---|---|
| `BNO085`, `BMP390`, `BH1750FVI-TR`, `XIAO_ESP32_S3` symbols; `IC_BNO085`, `BMP390`, `XDCR_BH1750FVI-TR`, `MODULE_XIAO_ESP32_S3` footprints; both STEP models | SnapEDA exports (user-supplied) | per SnapEDA terms |
| `Teensy4.1` symbol | [XenGi/teensy_library](https://github.com/XenGi/teensy_library) | MIT (© 2015 Ricardo Band) |
| `Teensy41` footprint | [XenGi/teensy.pretty](https://github.com/XenGi/teensy.pretty) | MIT (© 2015 Ricardo Band) |
| `SeeedStudio_XIAO_ESP32S3` footprint | `gitlab.fabcloud.org/ricardo.marques/kicad` | **not stated** — check before redistributing |
| `TJA1051T`, `TCA9548APWR`, `INA228`, `INA226`, `SHT4x` symbols + 8 footprints | KiCad 10.0.5 stock libraries | CC-BY-SA-4.0 + KiCad library exception |
| `ADXL375` symbol | derived from KiCad `Sensor_Motion:ADXL343` | CC-BY-SA-4.0 + KiCad library exception |
| `Pololu_D36V50F5_module`, `Pololu_A4988_carrier`, `Pololu_D36V6F15_module`, `Littelfuse_NANO2_154_holder` STEP models | made for this repo: plain coloured boxes, no vendor data | no third-party terms |

KiCad's library exception permits use in a design without licensing the design under CC-BY-SA. The
copied library files themselves remain under their original terms.

## 3D models

`IC_BNO085` and `XDCR_BH1750FVI-TR` point at `${KIPRJMOD}/../lib/dreams_v3.3dshapes/`; both STEP files
are present. The nine stock footprints use `${KICAD10_3DMODEL_DIR}` and resolve from the install.

Two were repaired: the fabcloud XIAO footprint referenced a **Seeed XIAO-nRF52840** model — the wrong
module, complete with a 180° rotation tuned for it — and that reference was removed, since a wrong
model silently misleads mechanical fit checks. `Teensy41` pointed at an undefined `${KICAD_USER_DIR}`
and was retargeted to `${KIPRJMOD}/../lib/dreams_v3.3dshapes/Teensy_4.1_Assembly.STEP`; drop XenGi's
19 MB STEP there if you want it. `BMP390`, `MODULE_XIAO_ESP32_S3` and `SeeedStudio_XIAO_ESP32S3` have
no model — SnapEDA did not ship one for those.

The three Pololu modules (`Pololu_D36V50F5`, `Pololu_Breakout-16_15.2x20.3mm` for the A4988 and
`Pololu_D36V6F5`) carry stand-in models made here (2026-10-15): boxes for the module board, its main
parts and its header, at the height it sits on an 8.5 mm socket (the D36V50F5 and the A4988) or on
its own header (the D36V6F15). They show the modules in renders and rough clearances, not exact
dimensions. KiCad 10.0.5 has no `Module/Pololu_Breakout-16` model, so the A4988 footprint's old
reference never resolved; it points at the stand-in now.

## Nothing left to source

The **M10-25Q GPS** no longer needs a module footprint — it lands on a **JST-XH connector**
(`Conn_JST_XH_1x06` / `J1`) and connects by cable, so the parts doc's "measure it by hand once in
hand" item is closed.

Still to check against the real parts: the GPS cable's pin order, and the GY-SHT41-D module's pin
labels against V3.1's back silkscreen.
