# V3.1 starter carrier

An interim board to get the boat moving before the full V3 carrier. It keeps the Pi 5 and the Pololu
5 V buck, swaps the Teensy for one Raspberry Pi Pico 2, and leaves out what the first trials don't
need: current sensing, the I²C mux and its sensors, the radar stepper and the winch kill. The full
V3 carrier now uses two Picos as well (rev E, 2026-10-13, with its own pin map) and, since rev F,
the same 10S Li-ion packs. This board keeps a header for a second Pico.

- **Files:** `Boat_PCB/Boat_PCB_V3_1/`, KiCad 10. It uses the shared library in `Boat_PCB/lib/`.
- **Board:** 98 × 67 mm, 2 layers, 1.6 mm FR-4, GND poured on both sides. The tall parts (the Pico,
  the 5 V and 15 V modules, the 2nd-Pico header and the two tall capacitors), most SMD parts and the
  SHT41 module are on the underside, so nothing on top under the Pi is taller than about 5 mm. 68
  footprints (19 underneath), rev B, 2026-12-24. **Order it as a 2-layer board.**
- **Checks:** ERC 0, DRC 0, 0 unconnected, schematic parity 0 (commands in `CLAUDE.md`).

- **Rev B (2026-12-24, board review):**
  - **Fewer parts to buy.** Apart from the Pololu 5 V module, the SHT41 module and what's in the
    resistor, capacitor, header and JST kits, every part comes from DigiKey, and the pod uses many of
    the same ones. The 15 V module is a RECOM part now, not a Pololu one. (**A rev A board** has the
    Pololu module's footprint mirrored: mount that module parts side down.)
  - The Pi's own USB-C must stay empty while the Pi is on this board (Power, below).
  - The RS-485 chip is an SN65HVD1780, a slower one that was in stock (J5, below).
  - The tether plug got a fifth pin for the cable's shield. A damaged GPS, receiver or water-sensor
    cable can't take down the board's 5 V or 3.3 V any more (F2, F3, R24). R6 is 4.7k, so the RP2350's
    input leakage can't lift it.
  - 42 V copper keeps 0.6 mm from everything else on both sides, and the 5 V copper stays 0.5 mm away
    from the Pi's signal pins. The schematic was redrawn with wires.

## Power

One 10S Li-ion pack (30–42 V) runs the whole boat: the drive VESCs take it directly, the winch goes
through its own off-board buck, and this board takes it on J1.

- **Input:** J1 (XT60, notch = negative) → F1 (2 A slow-blow fuse in a small holder, Littelfuse
  0154002.DRT) → Q1 (IRF9540N reverse-polarity P-FET) → D2 (SMBJ43A TVS) and C1 (100 µF 63 V). R27
  and R1 divide the pack's voltage for Q1's gate: 7.6 V at 30 V, 10.7 V at 42 V. D2 starts to
  conduct somewhere between 47.8 and 52.8 V, so it takes the big spikes; C1 keeps ordinary plug-in
  spikes under the 5 V module's 50 V limit.
- **C1 has to be a low-ESR type** (Nichicon UPW1J101MPD). We estimate that with a general-purpose
  capacitor the spike from plugging in a full pack passes 50 V in the cold. With this one it stays
  under about 46 V.
- **The pack needs its own main fuse,** right at the pack and rated for 58 V DC or more. It protects
  the drive and winch wiring, which F1 never sees. F1 can break 50 A at 125 V DC and 300 A at 32 V
  DC, and a dead short on a full pack can give more. Its fuse pulls straight out with tweezers. A
  spare is a Littelfuse 0454002.MR, or the fuse out of a second 0154002.DRT.
- **Why Q1:** the D36V50F5's own reverse protection only covers 40 V, and a full 10S pack is 42 V.
- **Pack voltage:** R2/R3 (100k / 7.5k) into ADC0, with C2 at the divider. V_pack = V_adc × 14.33, so
  42 V reads 2.93 V and full scale (3.3 V) is 47.3 V.
- **5 V:** U1 (Pololu D36V50F5) gives about 5.4 A from 36 V, but only about 4.5 A from a full pack
  by [Pololu's curve](https://www.pololu.com/product/4091), and that's in open air. A Pi 5 with a
  camera takes well under that; the last step of the first power-up tests it. U1 feeds the Pi 5
  through header pins 2 and 4, the Pico's VSYS through D3 (B5819W), the GPS (through F2), the RC
  receiver (through F3), the CAN transceiver and the 2nd-Pico header. F2 and F3 are the same
  resettable fuse (Littelfuse 1206L035/16YR: 0.35 A hold, 0.75 A trip): with a damaged GPS or
  receiver cable the boat runs on without that part. A dead short still draws several amps until its
  fuse trips, so it can restart the Pi once. F3 is sized for a receiver that powers no servos. C3
  (470 µF) is the bulk.
- **Why the 5 V feed takes a detour:** the Pi's 5 V pins (2 and 4) are on the socket's outer row,
  and the inner row (3V3, GPIO2/3) can't be crossed. So the 5 V copper runs round the socket's left
  end, on both layers, and comes into pins 2 and 4 from the board edge. It stays 0.5 mm away from
  every Pi signal pin, so a solder bridge can't easily put 5 V on a GPIO. Beside pin 1 it's only 0.4
  mm wide on each layer, for about a millimetre. The whole run from U1 to the Pi drops about 10 mV
  at 5 A.
- **Never plug power into the Pi's own USB-C while the Pi is on this board.** The Pi joins its USB-C
  and its header's 5 V pins, and nothing stands between those pins and U1. U1 can't take current
  pushed back into its output. So it's this board or USB-C, never both: put a piece of tape over the
  Pi's USB-C socket. To run the Pi on a desk, take it off the board. The board says so next to U1.
- **42 V spacing:** every net that can reach pack voltage keeps 0.6 mm from all other copper on both
  sides (IPC-2221B's figure for bare outer copper), and a rule in `Boat_PCB_V3_1.kicad_dru` checks
  it. Coat the finished board anyway, because the hull is damp. Keep the coating out of the
  connectors, the sockets and the SHT41.
- **3.3 V:** the Pico's own 3V3 pin (about 300 mA available) feeds the SHT41, the Qwiic socket, the
  I²C pull-ups, the RS-485 transceiver and the CAN transceiver's logic side. R24 (120 Ω) sits in the
  Qwiic socket's 3.3 V wire, because a water sensor's cable goes overboard: if it's cut or soaked, the
  short is held to about 27 mA and the Pico and the pod link keep running. A TMP117 or TMP119 chip
  takes well under 1 mA, so R24 costs it less than 0.1 V, but its breakout board also has a power
  light: cut the board's LED jumper before potting it, which keeps the light's warmth off the sensor
  too.
- **Pod:** U2 (RECOM R-78HB15-0.5, 0.5 A, on the underside) makes 15 V for the tether. It has no fuse
  of its own, since the module protects itself against a short and restarts by itself. Its output may
  only feed a capacitor over 100 µF through a diode, which the pod has (D1). The pod takes 8 to 36 V,
  so it must never see the pack. It's on whenever this board is on: nothing here switches it off.
- **On a bench supply:** give J1 20 V or more. That runs everything, the pod's 15 V included, so a
  24 V supply or a charged 6S pack does for testing. The drives and the winch still need the real
  pack.

## What else is on it

- **Pi 5:** face down on the 40-pin socket and its four standoff holes, with the USB and Ethernet end
  at the board's right edge. **Standoff height = socket height + 2.5 mm** (next point). The header
  carries power only. The Pi talks to the Pico over a USB cable, which also flashes it.
- **Pi standoffs and socket height:** the four holes are 2.7 mm, the same as the Pi's (M2.5), each
  inside a 6 mm circle with no tracks or vias, only GND pour under the solder mask, so a 6 mm round
  standoff fits at all four. Use nylon or printed ones: the 5 V copper starts 3.2 mm from the centre
  of the one beside pin 1. With its header fully seated, the Pi sits 2.5 mm above the socket's top
  (the header's plastic base). One extra-tall 2×20 stacking header ([Adafruit
  1979](https://www.adafruit.com/product/1979), 23 mm) takes 25.5 mm standoffs: 25 mm ones with a
  0.5 mm washer, or printed ones. Trim its long pins once it's soldered. Three short ones stacked
  ([Adafruit 4079](https://www.adafruit.com/product/4079), 8.5 mm each) take 28 mm and work too, but
  every joint in the stack adds a little resistance to the two pins that carry the Pi's 5 V. Measure
  the real header before making the standoffs. A standard 8.5 mm socket alone is far too short. Don't
  go below 23 mm: the Pi's USB and Ethernet jacks (about 16 mm) hang over SW1 and J9, and the cooler
  (Geekworm H505, about 12 mm) needs about that much too. SW1 has to be a low button, about 4.3 mm
  tall (an Omron B3F-1000 is).
- **Pi cooling:** face down, the Pi's SoC faces the board. Only short parts are left under it (about
  5 mm at most), so on 25.5 mm standoffs there's about 20 mm for a heatsink or cooler.
- **Pico 2:** socketed on the underside, hanging under the board, so a Pico, Pico 2 or a W variant
  fits; the W's antenna keep-out is kept clear. The Pico 2 with its headers already soldered on
  (Raspberry Pi SC1632) saves 40 joints and costs about the same. Its USB end faces the right edge,
  under the Pi's USB ports, so a short cable reaches the Pi. Its BOOTSEL button faces down and stays
  in reach. Nine flat resistors sit between its socket rows on top. Underneath, nothing but the 1 mm
  VSYS diode D3 and those resistors' trimmed leads sit between the board and the Pico, so it also
  fits soldered straight on its own headers instead of the 8.5 mm sockets.
- **CAN:** U4 (TJA1051T/3) on GP10/GP11, driven by can2040 on the PIO. J3 and J4 are the same bus,
  for daisy-chaining the VESCs. The 120 Ω terminator R5 is always in, because this board sits at one
  end of the bus. To see whether the other end has one, plug everything in, leave the power off and
  measure CANH to CANL: about 60 Ω is right, and 120 Ω (only R5) still works on a short cable. The
  transceiver stands ±58 V on the bus by its datasheet, so it has no clamp.
- **Pod tether (J5):** RS-485 through U5 (SN65HVD1780) with DE and ~RE together on GP2, R6 holding
  it in receive and R7 terminating this end, plus the 15 V feed. It runs at 115,200 baud or slower.
  The chip stands ±70 V on the cable, so it has no clamp either, but it isn't rated for static on
  the cable: **plug and unplug the tether only while the boat is off.** (A THVD2410DR fits the same
  pins and is rated for it. Use the same chip at both ends.) Pins 1-4 are in the same order as the
  pod's J1; pin 5 is the cable's shield, grounded at this end only. **Mark J5 and its plug with
  coloured tape:** a smaller JST-XH plug (RC, CAN, leak) can still be pushed into it, and pin 2 is
  15 V.
- **GPS (J6):** UART on a PIO UART (GP6 TX, GP7 RX, 1 kΩ series) and its built-in compass on I²C0.
  Fed 5 V through F2. **Check the plug's wires before it goes in:** the clock's pin is next to the 5
  V pin, and 5 V on it can kill the SHT41 and the Pico's pin. The M10-25Q's own cable ends in a tiny
  6-pin SH1.0 plug. Cut that off, splice each wire to a 24-26 AWG one (its own wires are too thin to
  hold well in a JST-XH crimp), and crimp a JST-XH 6-pin plug on, wire by wire from the table below.
  While you're splicing, put a 120 Ω resistor from the kit into the SCL wire and one into the SDA
  wire: if 5 V ever gets onto them, it limits the current into the Pico and the SHT41.
- **SHT41 (J8):** a Teyleten Robot GY-SHT41-D module for the hull air. It's soldered straight onto
  the carrier's underside on its 4-pin 0.1 in header under the top-left corner, sensor side down,
  away from the Pi's heat. It has no regulator, so VIN goes to 3V3: the SHT41 is 3.6 V max, and the
  module's 10k pull-ups then sit at the Pico's 3.3 V.
- **Qwiic (J9, WATER), optional:** I²C0 at 3.3 V, for a water-temperature sensor on the boat itself (a
  TMP117 or TMP119 breakout, potted on its cable). The pod has its own probe, so leave J9 off if you
  don't need a second one. Addresses: SHT41 0x44, TMP117/TMP119 0x48, compass 0x0D, 0x0E or 0x1E, so
  one bus is enough. The boards' own pull-ups and R13/R14 add up to somewhere between 1.2 and 2.5 kΩ,
  which is fine at 100 kHz. Keep the sensor's cable to about 1 m. A Qwiic plug has no lock, so glue it
  in and tie its cable down.
- **RC (J7):** the back legend names the receiver's wires, as J6's names the GPS's: its SBUS or TX
  wire goes to pin 3. SBUS, inverted by the Pico's UART with no extra chip, or CRSF/ELRS, on UART1.
- **Hull leak (J11, J12):** excited probes. LEAK_EXC (GP18) feeds each probe through 100 kΩ, and ADC1
  and ADC2 read them through 1 kΩ.
- **ESC headers:** J13 (winch) and J15/J16 (drive L/R, a fallback if the drive isn't on CAN).
  Servo-style, signal through 330 Ω, middle pin open so an ESC's BEC can't back-feed the 5 V rail.
- **Winch home switch (J14):** 10 kΩ pull-up, then 1 kΩ and 100 nF into GP17. Use a normally closed
  switch that opens when the pod is home. **GP17 then reads high when the pod is home and low while
  the winch may wind in.** A broken wire reads high too, so it stops the winch.
- **2nd-Pico header (J17, 2×7, underside):** 5 V, 3V3, GND, I²C0, a UART pair on GP20/21 and GP3,
  GP12, GP13, GP22. Its 3V3 pin is this Pico's own supply, for small sensors only (under 100 mA):
  leave the second Pico's 3V3 pin open, because two regulators must never be tied together. Its UART
  pins are marked GP20 and GP21, after this Pico's own pins: GP20 sends, so it goes to the second
  Pico's receive pin. GP22 (SDA) and GP3 (SCL) can also be a second I²C bus, which would take the
  compass off the one the water sensor uses. J17 sits 3 mm below the Pico's socket, so a 2×7 IDC
  ribbon plug fits. Its pin legend is on the top side, round its solder joints.
- **SW1, optional:** resets the Pico. It's under the Pi's USB end, at the board's top edge. Hold
  BOOTSEL (under the board) and tap SW1 for the UF2 bootloader; Arduino-Pico can also reboot the
  Pico into it over USB.

## Layout

The XT60, every JST-XH and the ESC headers are top-entry and sit outside the Pi, so their cables
plug in with the Pi fitted. The Qwiic socket is under the Pi's USB end on the right edge and takes
its cable from the side. The 2nd-Pico header (J17) and the Pico's USB port are on the underside.

- **Left edge:** RC (J7) and GPS (J6), then the XT60 (J1) in the corner.
- **Bottom edge:** F1, then leak L/R, the winch home switch, CAN A/B, the pod tether and the three ESC
  headers.
- **Beside the left edge, just outside the Pi:** Q1 and the pack test hole TP4, in the column between
  the connectors and U1.
- **Under the Pi, on top:** only short parts. These are the Pico's resistor bank, the pack divider,
  Q1's gate resistors, reset, the test holes TP1–TP3 and TP5, the RS-485 and ESC resistors, and the
  Qwiic socket on the right edge. The test points are bare holes for a meter probe.
- **Underside:** the Pico, with its USB end toward the right edge, and U1 at the left, just above
  the Pi socket's left end, with its VOUT pins nearest the Pi's 5 V pins. U2 (the 15 V module), the
  2nd-Pico header J17, C1 to C9, the SHT41 module under the top-left corner, the fuses F2 and F3
  beside the plugs they protect and the other SMD parts are here too. Apart from the 1 mm diode D3,
  none of them sit under the Pico. U2 is the tallest, at 17.5 mm, then the Pico with its USB plug in,
  at about 17 mm, and C3, at 16 mm.
- **Mounting:** at least 22 mm off whatever it sits on, on M2.5 standoffs under the Pi's four holes.
  The four 3.2 mm holes along the top and right edges (H1 to H4) take M3 standoffs as well, up to 6
  mm across, but don't use those alone: plugging in the XT60 pushes hard on the corner they don't
  hold.
- **The Pico's USB plug** sits right beside the Pi standoff at (74.5, 3.5). Use a slim or
  right-angle plug, or a standoff no more than 5 mm wide there.

## Pico pin map

| Pin | GPIO | Use | Pin | GPIO | Use |
|---|---|---|---|---|---|
| 1 | GP0 | RS-485 TX (UART0) | 21 | GP16 | Winch ESC PWM |
| 2 | GP1 | RS-485 RX (UART0) | 22 | GP17 | Winch home switch |
| 4 | GP2 | RS-485 DE + ~RE | 24 | GP18 | Leak excite |
| 5 | GP3 | 2nd-Pico header | 25 | GP19 | Free |
| 6 | GP4 | I²C0 SDA | 26 | GP20 | 2nd-Pico UART TX (PIO) |
| 7 | GP5 | I²C0 SCL | 27 | GP21 | 2nd-Pico UART RX (PIO) |
| 9 | GP6 | GPS TX (PIO UART) | 29 | GP22 | 2nd-Pico header |
| 10 | GP7 | GPS RX (PIO UART) | 30 | RUN | SW1 reset |
| 11 | GP8 | RC TX (UART1) | 31 | GP26 / ADC0 | Pack voltage |
| 12 | GP9 | RC RX (UART1) | 32 | GP27 / ADC1 | Leak L |
| 14 | GP10 | CAN RX (can2040) | 34 | GP28 / ADC2 | Leak R |
| 15 | GP11 | CAN TX (can2040) | 36 | 3V3 | Sensor and transceiver 3.3 V |
| 16 | GP12 | 2nd-Pico header | 39 | VSYS | 5 V through D3 |
| 17 | GP13 | 2nd-Pico header | 40 | VBUS | Not connected |
| 19 | GP14 | Drive L ESC PWM | 35, 37 | ADC_VREF, 3V3_EN | Not connected |
| 20 | GP15 | Drive R ESC PWM | | | |

## Connectors

| Ref | Name | Pins |
|---|---|---|
| J1 | 10S pack in (XT60) | 1 −, 2 + |
| J3, J4 | CAN A, CAN B (JST-XH 3) | 1 CANH, 2 CANL, 3 GND |
| J5 | Pod tether (JST-XH 5) | 1 GND, 2 +15 V, 3 RS-485 A, 4 RS-485 B, 5 shield (GND) |
| J6 | GPS (JST-XH 6) | 1 TX (from the GPS), 2 RX (to the GPS), 3 GND, 4 5 V, 5 SCL, 6 SDA |
| J7 | RC receiver (JST-XH 4) | 1 GND, 2 5 V, 3 SBUS or TX (from the receiver), 4 RX (to the receiver) |
| J8 | SHT41 module, GY-SHT41-D (0.1 in, underside) | 1 VIN (3V3), 2 GND, 3 SCL, 4 SDA |
| J9 | Qwiic, optional (JST-SH 4) | 1 GND, 2 3V3, 3 SDA, 4 SCL |
| J11, J12 | Hull leak L, R (JST-XH 2) | 1 GND, 2 probe |
| J13, J15, J16 | Winch, drive L, drive R ESC (0.1 in) | 1 signal, 2 open, 3 GND |
| J14 | Winch home switch (JST-XH 2) | 1 GND, 2 switch |
| J17 | 2nd Pico (2×7, 0.1 in, underside) | 1/2 5 V, 3/4/6 GND, 5 3V3, 7 SDA, 8 SCL, 9 GP20 (this Pico sends), 10 GP21 (this Pico receives), 11 GP3, 12 GP12, 13 GP13, 14 GP22 |

The back silkscreen carries the same pin legend beside every connector, except J9 (a Qwiic plug only
goes in one way) and J17, whose legend is on the top.

## Order of assembly

Low parts first, and last whatever would keep the iron away from something else:

1. **Surface-mount, top:** F1, and J9 if you want it. For F1, take the fuse out first, tin one pad,
   slide the holder into it, then solder the other end.
2. **Surface-mount, underside:** U4, U5, D2, D3, F2, F3. U4 (printed CAN: the TJA1051) and U5
   (printed RS485: the SN65HVD1780) are the same size and must not be swapped, so solder one before
   you open the other's bag. Their pin 1 goes to the small triangle. D2's band goes to the end nearer
   the Pi's socket, and D3's to the end nearer the board's top edge. D2 the wrong way round shorts
   the pack.
3. **Flat resistors.**
4. **Low parts on top:** SW1 if you want it, the ESC headers, the JST-XH connectors, then J1 and Q1.
   Look for solder bridges round J6's pins 4 to 6 underneath: pin 4 is 5 V.
5. **J2, the Pi's socket.** Trim its pins underneath afterwards. It has to come before C1, C3 and U1:
   those stand 2 to 3 mm from its pins and would be in the iron's way.
6. **Underside:** C2 and C5 to C9, then C3 and C1. **C1 is the 100 µF 63 V one and C3 the 470 µF 35
   V one,** as printed inside their outlines. They're the same width, and a 35 V capacitor on the
   pack can burst. The long lead goes to the +. Stand them straight: there's only about 0.6 mm
   between them.
7. **U1 and U2.** U1 goes on with its coil facing away from the carrier. The pin names printed on it
   then face the carrier, so you can't read them once it's in place: the back silkscreen says COIL
   SIDE UP, PIN NAMES DOWN. The other way round, its pins land in the wrong holes and the pack
   destroys it. Before soldering, check with a meter that its GND pins land on GND. Its screw holes
   sit close to 42 V copper: use nylon screws there, or none. U2 stands on its three pins; its corner
   mark on the silkscreen shows pin 1. Then J17.
8. **The Pico's two socket strips.** Leave the SHT41 module off until step 6 of the power-up list
   below.

Slide heat-shrink over Q1's metal tab: it's at pack voltage and stands beside the RC and GPS plugs.

## Wiring the boat

- **Bring every negative to one bus bar:** the pack, both VESCs, the winch's supply and J1, with
  crimped or soldered lugs. Pull on each one before a run. If a VESC's own negative comes loose, its
  motor current goes home through the thin CAN or ESC ground wire and this board instead, and melts
  it.
- **Use 22 AWG for the CAN ground wire,** not 26 to 28. It's the thickest a JST-XH contact takes.
- **Wire three of the four pins on the VESC's CAN port.** Flipsky's [manual for its 4.12
  controller](https://cdn.shopify.com/s/files/1/0011/4039/1996/files/FSESC_4.12_50A_MANUAL_20181106.pdf.pdf)
  shows them as −, CANL, CANH and 5 V, the other way round from J3 and J4. Leave the 5 V pin empty,
  and check the order printed on your own controller first.
- **Switch the boat on at the pack's own plug, not at J1.** If J1 goes in while the VESCs' CAN or
  ESC cables are connected, the plug-in surge can run through their thin ground wires. If J1 has to
  come out, unplug those cables first and put them back last. A full pack pushed straight into J1
  also puts an estimated 75 to 115 A through Q1 for some tens of microseconds, and it's rated for 76
  A. A plug with an anti-spark resistor at the pack (an XT90-S) avoids that.
- **Set both VESCs in VESC Tool before the first water test:**
  - *Battery current min (regen)*: about −1 A, or 0. *Maximum input voltage*: 45 to 46 V, not the
    default 57 V. A full pack's protection board can refuse the braking current. The bus voltage then
    climbs until the VESC gives up, and this board's regulators only survive 50 V.
  - *App timeout*: 0.5 s or less, so the motors stop when the CAN messages do.
  - Node IDs 1 and 2.
- **Pick a pack protection board (BMS)** whose charge-current limit is above that regen setting.

## Before the first power-up

1. **Check the Pi's socket with a meter.** With no power anywhere, seat the Pi for a moment and
   measure from TP2 to the solder joints of the Pi's own header, which face up. Pins 2 and 4 must
   beep: they're the first two in the outer row, at the end away from the USB jacks. Pin 1, beside
   pin 2, must not. Then take the Pi off again. The socket's column order was set from a real board
   and was transposed once on V2: backwards, it puts 5 V on the Pi's 3V3 rail.
2. Check J1's polarity (XT60 notch = negative) and that F1's fuse sits flat in its holder.
3. **Power it up bare first:** no Pi, no Pico, no SHT41 module and nothing plugged in but J1. A
   bench supply at 30 to 36 V, limited to about 0.5 A, is safer than a pack here. There should be 5
   V at TP2 and 15 V on J5 pin 2 (U2 may read a little high with nothing plugged in). Then short
   J6's pins 3 and 4 for a few seconds, once: F2 should trip, and 5 V at TP2 should come back while
   the short is still there.
4. Switch off, fit the Pico and switch on again: 3.3 V at TP3.
5. **Check the GPS before its I²C wires go in the plug.** Power it from its 5 V and GND wires alone
   and measure its TX, SCL and SDA wires: they should sit at 3.3 V, not 5 V. The SHT41 takes 3.6 V at
   most, and the Pico's pins only stand 5 V while it's powered.
6. Switch off and solder the SHT41 module on, sensor side down, with the column marked SDA, SCL,
   GND, VIN on the back silkscreen. Never feed it 5 V: it has no regulator.
7. Raise the supply's limit to about 1.5 A, or change to the pack: a busy Pi needs more than 0.5 A.
   Put tape over the Pi's USB-C socket, then fit the Pi.
8. With the Pi running hard, measure 5 V on the socket's joints for pins 2 and 6, from below. The Pi
   warns below 4.63 V.
9. **Meter the tether before powering the pod:** J5 pin to pod pad, one wire at a time. 15 V on the
   A or B wire burns out the 120 Ω terminators at both ends (R7 here, R2 on the pod).
10. **Before the first run, a heat test:** close the hull, use a full pack and run `stress` on the
    Pi for 20 minutes. `vcgencmd get_throttled` has to answer `0x0`. The 5 V has to stay above
    4.9 V; `vcgencmd pmic_read_adc EXT5V_V` reads it where it reaches the Pi, so the hull can stay
    closed.

## Firmware notes

- C++ with Arduino-Pico or the Pico SDK. On the RP2350, can2040 needs Pico SDK 2.0 or later.
- **Watchdog, always on:** start the RP2350's hardware watchdog at boot (100–250 ms) and feed it only
  from the main loop, after the inputs have been checked. The PWM outputs run by themselves in
  hardware, so a hung program leaves the winch and the drive ESCs at their last setting. A watchdog
  reset stops the pulses, and the ESCs stop with them. Nothing outside the Pico can do that on this
  board, because the Pi isn't wired to the Pico's reset.
- **When a link drops:** set the receiver's failsafe to "no pulses" or a known neutral, act on SBUS's
  frame-lost and failsafe bits, and stop the winch and the drives when the Pi's heartbeat over USB
  stops.
- **A stuck I²C bus:** a damaged GPS or water-sensor cable can hold SDA low. Send 9 clock pulses,
  restart the bus, and carry on without the sensor that doesn't answer. That frees a sensor that
  hangs, but not a wire shorted to ground: then nothing on I²C0 answers, the water temperature
  included, until that cable is unplugged. If that matters on a run, take the compass off this bus:
  wire its SDA and SCL to J17's GP22 and GP3 instead of J6. Those two have no pull-ups here, so use
  the GPS board's own, or add 4.7 kΩ from each to 3V3.
- **Turn on the Pico's pull-ups on GP7 and GP9** (`gpio_pull_up`), the GPS and RC receive pins, so
  an unplugged or cut cable doesn't look like data. That goes for SBUS too, but its idle level is the
  other way round: an unplugged receiver then reads as a break that never ends. Drop bytes with
  framing errors, and time the link out on whole valid frames, not on bytes.
- **ADC pins:** call `adc_gpio_init()` on GP26, GP27 and GP28 (Arduino's `analogRead()` does it for
  you). It turns off the pins' default pull-down, which would make a dry leak probe read as wet.
- **SBUS:** 100 kbaud, 8E2, inverted. Invert RX on GP9 in the GPIO block (`gpio_set_inover`).
- **Leak:** drive GP18 high, wait about 10 ms, read ADC1 and ADC2, then drive it low again. A probe
  held at DC corrodes.
- **The pod can't be switched off from here,** so its firmware needs its own watchdog. Otherwise only
  switching the whole boat off restarts it.
- **RS-485:** 115,200 baud or slower. Drive GP2 high to transmit; R6 holds the transceiver in
  receive otherwise. It's a slow chip: raise GP2 about 20 µs before the first byte, and drop it only
  once the last stop bit is out (`uart_tx_wait_blocking()`). Wait at least 20 µs after a frame from
  the pod before answering it. Turn on GP1's pull-up (`gpio_pull_up(1)`): the transceiver lets go of
  that line while it transmits, and the Pico's default pull-down would read as a break.
- **The Pi's `config.txt`** needs `usb_max_current_enable=1`: it can't tell what feeds its header,
  so it limits its USB ports to 600 mA otherwise.
- **The Pi gets no warning when the pack goes:** a pulled plug or a tripped BMS cuts it off at once.
  Use its read-only (overlay) file system, and have the Pico report the pack voltage so the Pi can
  shut down cleanly before the BMS steps in.
