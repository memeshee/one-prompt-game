#!/usr/bin/env bash
# Render the video: prompt card, work cards, the game's deterministic stills, then
# make.fun's 16:9 referral end card laid over the last 2.5 s with the code typed in.
#
#   tools/render.sh
#
# Env: CODE (referral code), FONT (JetBrains Mono Bold), CARD (transparent VP9 WebM),
#      BADGE (16:9 badge overlay PNG), OUT (directory holding frames/ and the card).
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
OUT="${OUT:-$ROOT/../out}"
FRAMES="$OUT/frames"
CARD="${CARD:-$OUT/card-16x9.webm}"
BADGE="${BADGE:-$OUT/badge-16x9.png}"
FONT="${FONT:-/home/kiter/.hermes/cache/scratch/game-bounty/preflight/jbm/fonts/ttf/JetBrainsMono-Bold.ttf}"
CODE="${CODE:-p9je0stk}"
VIDEO="${VIDEO:-$OUT/game-video.mp4}"

W=1920 H=1080 FPS=60
LEN=2.5          # the card's length
REST=1.433       # when its referral field comes to rest
CX=432 CY=694 CW=5 CH=77 MID=733 SIZE=62   # 16:9 field, from press-manifest.json

PROMPT_DUR=3.2
WORK_DUR=1.6
GAME_DUR=0.92

for f in "$FRAMES/p000.png" "$FRAMES/g000.png" "$CARD" "$BADGE" "$FONT"; do
  [ -f "$f" ] || { echo "missing $f" >&2; exit 1; }
done

LIST="$(mktemp)"
trap 'rm -f "$LIST"' EXIT

# one concat entry per still, in order: prompt, the agent working, the run
emit() { printf "file '%s'\nduration %s\n" "$1" "$2" >> "$LIST"; }
emit "$FRAMES/p000.png" "$PROMPT_DUR"
for f in "$FRAMES"/w*.png; do emit "$f" "$WORK_DUR"; done
for f in "$FRAMES"/g*.png; do emit "$f" "$GAME_DUR"; done
# concat demuxer needs the last frame named twice to keep its duration
LAST="$(ls "$FRAMES"/g*.png | sort | tail -1)"
emit "$LAST" "$GAME_DUR"

DUR=$(awk -v p="$PROMPT_DUR" -v w="$WORK_DUR" -v g="$GAME_DUR" -v nw="$(ls "$FRAMES"/w*.png | wc -l)" -v ng="$(ls "$FRAMES"/g*.png | wc -l)" \
      'BEGIN{printf "%.3f", p + w*nw + g*ng}')
T=$(awk -v d="$DUR" -v l="$LEN" 'BEGIN{printf "%.3f", d-l}')
echo "clip ${DUR}s, card from ${T}s, code ${CODE}"

# typing: one drawtext per prefix, each switched on 60 ms after the one before it
TYPE=""
i=0
while [ "$i" -lt "${#CODE}" ]; do
  i=$((i+1))
  TYPE="${TYPE},drawtext=fontfile=${FONT}:text=${CODE:0:$i}:fontsize=${SIZE}:fontcolor=0x191419:x=${CX}:y=${MID}-(ascent-descent)/2:enable='gte(t,${T}+${REST}+$(awk -v i=$i 'BEGIN{printf "%.3f", 0.06 + (i-1)*0.06}'))'"
done

ffmpeg -y -hide_banner -loglevel warning -stats \
  -f concat -safe 0 -i "$LIST" \
  -c:v libvpx-vp9 -i "$CARD" \
  -i "$BADGE" \
  -filter_complex "
    [0:v]fps=${FPS},scale=${W}:${H},setsar=1,format=yuva420p,split[clip][soft];
    [soft]gblur=sigma=28,eq=saturation=0.35,fade=t=in:st=${T}:d=0.8:alpha=1[softb];
    [clip][softb]overlay=format=auto[washed];
    [2:v]format=rgba[badge];
    [washed][badge]overlay=0:0:enable='lt(t,${T})'[bg];
    [1:v]format=yuva420p,setpts=PTS-STARTPTS+${T}/TB[card];
    [bg][card]overlay=eof_action=pass:format=auto,
    drawbox=x=$((CX-2)):y=$((CY-2)):w=$((CW+4)):h=$((CH+4)):color=0xffffff:t=fill:enable='gte(t,${T}+${REST})'
    ${TYPE},
    format=yuv420p[v]" \
  -map "[v]" -an \
  -c:v libx264 -preset slow -crf 18 -pix_fmt yuv420p -r ${FPS} \
  -movflags +faststart "$VIDEO"

echo "wrote $VIDEO"
ffprobe -v error -show_entries format=duration,size -show_entries stream=codec_name,width,height,pix_fmt \
  -of default=noprint_wrappers=1 "$VIDEO"
