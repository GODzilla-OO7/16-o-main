# The 16-0 music

Every note is written in these scripts and played on sampled instruments by [music-skill](https://github.com/owoevan-dev/music-skill) (MIT).

- `theme.py`: the hook the whole game shares
- `match/`: 16 bars in five layers the game fades between (calm, drive, tension, last over, on fire)
- `lobby/`: the menu, 32 bars. Its calm layer plays before a match
- `scenes.py`: warm, dark and glory for the stories
- `stings/`: four, six, wicket, fifty, win, lose, over, walk-out, appeal, review, free hit

Set `MUSIC_SKILL` and `MUSIC_SKILL_CONFIG`, run a `compose.py`, render with the skill's `studio.py render <piece>/song.json --output <piece>/out`, then `ship.py` cuts the loops and writes `public/audio`.
