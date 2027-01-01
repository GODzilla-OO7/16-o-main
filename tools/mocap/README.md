# Recorded human movement

`retarget.py` fits clips from the Carnegie Mellon University motion capture database to the game's skeleton: how fielders walk, jog and run, and how they stand about between balls.

The data is free to use in commercial projects, with no restrictions. CMU asks for this line: "The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217." The files are Bruce Hahne's BVH conversion, which adds no terms of its own.

1. `git clone --depth 1 https://github.com/una-dinosauria/cmu-mocap`
2. `python3 -I retarget.py <that folder>` (needs numpy and scipy). It changes `public/3d/cricketer.bin`, so run it after `tools/blender/clips.py`.
