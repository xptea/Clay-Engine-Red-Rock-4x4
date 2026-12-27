# Clay Engine - Red Rock 4x4

![A blue VOID pickup crossing a creek in Red Rock 4x4](red-rock-4x4.png)

Drive a four-wheel-drive pickup along Red Rock Canyon Trail. Follow the ruts through red sandstone, ease over ledges, and cross the creek where the trail disappears under the water. Press **Enter** to let the truck drive the route while you look around.

## Play

Install [Clay](https://clayengine.com) and open the folder containing `clay.json` in Clay Launcher. The project includes the baked models, terrain, textures and 25 gameplay audio clips.

To run it from a terminal with Clay 0.5.10 installed, use

```sh
git clone https://github.com/xptea/Clay-Engine-Red-Rock-4x4.git
cd Clay-Engine-Red-Rock-4x4
clay run
```

## Controls

| Input | Action |
| --- | --- |
| W / S or up / down | Accelerate, brake and reverse |
| A / D or left / right | Steer |
| Space | Handbrake |
| Mouse drag | Look around the truck |
| Enter | Toggle autopilot. Driving input takes control back. |
| R | Recover on the trail |
| M | Toggle sound |
| F2 | Toggle performance statistics |

![Gameplay from the chase camera on Red Rock Canyon Trail](docs/gameplay.png)

## Development

The entry point is `main.ts`. Vehicle physics and driving controls live in `src/truck`, terrain and vegetation in `src/world`, and camera and render passes in `src/film`. Editable model sources are in `models`. The game runs with the included assets.

Run `clay check --json` to check the project. Run `clay test tests/creek-check.ts --size 1920x1080` to test water reflections through internal resolution changes.

To capture the cover in the game, run `clay test tests/cover.ts --size 2560x1440`. The capture script hides the driving display and draws the title for the screenshot only.

See [credits and asset licenses](CREDITS.md).
