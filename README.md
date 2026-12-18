# NEON OVERDRIVE — ELGAPO GAMES

Original single-player neon city survival prototype: tactical first-person shooting, scavenged supplies, deployable cover, a shrinking safe zone, drivable street vehicles, wave combat, grenades, Vertex Overdrive, and runtime-generated particle effects. It uses original placeholder geometry and does not include third-party game assets.

## Open and generate the test scene

1. Open this folder in Unity 2022.3 LTS or newer and wait for package import. The editor setup creates the test scene and prefabs on first import.
2. If the scene was not generated, select **NEON OVERDRIVE → Build Test Scene** from the Unity menu.
3. Open `Assets/Scenes/NeonOverdriveTest.unity` and press Play.

The setup command creates a compact neon city district, materials, enemy/grenade prefabs, vehicle, loot, safe-zone boundary, UI, and their scene references, then adds the test scene to Build Settings. Muzzle flashes, hit sparks, destruction bursts, and grenade explosions are generated at runtime, so no external particle assets are required.

## Controls

- **WASD** move; **mouse** look and aim.
- **Left mouse** fire; **right mouse** aim down sights.
- **Left Shift** sprint; **C** while sprinting to slide; **Space** jump.
- **R** reload; **G** throw a grenade.
- Press **B** to spend a charge and place temporary neon cover; collect cover caches to restock.
- Switch the VX-9 pulse rifle and VR-12 burst carbine with **1/2** or the mouse wheel.
- Walk into glowing supply drops to collect health, ammo, grenades, or Vertex charge.
- Aim at the VE-7 Street Runner and press **E** to enter; use **WASD** to drive, **Space** to brake, and **E** to exit.
- Stay inside the neon boundary; it starts closing after 35 seconds and damages players caught outside.
- **Q** activate Vertex Overdrive once its charge reaches 100%.
- **Mouse wheel** switches between the configured weapons.

## Notes

- The project uses Unity's built-in render pipeline and legacy Input Manager for broad editor compatibility.
- Assign audio clips in the `NeonAudioManager` inspector to enable sound effects.
- Enemies use simple runtime steering and do not require a baked NavMesh.
- The project is a playable PvE prototype, not a networked multiplayer battle royale or a full-scale open-world game.
- The project source was generated without a Unity Editor/compiler available in the execution environment. Open it in Unity to import packages and validate/play the generated scene.
