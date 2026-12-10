#!/usr/bin/env bash
# Downloads the two licensed adhan recordings from Wikimedia Commons, verifies the
# SHA-1 published on each Commons file page, extracts the audio track and writes
# loudness-normalised mono MP3s to public/audio/. Run in CI (needs network + ffmpeg).
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p public/audio .cache
UA="RegayRamazan/1.0 (https://github.com/rebar9988-max/Regay.ramazan)"
fetch() { # url sha1 out
  local url="$1" sha="$2" out="$3"
  if [ ! -f "$out" ] || [ "$(sha1sum "$out" | cut -d' ' -f1)" != "$sha" ]; then
    curl -fL --retry 3 -A "$UA" -o "$out" "$url"
  fi
  local got; got=$(sha1sum "$out" | cut -d' ' -f1)
  [ "$got" = "$sha" ] || { echo "::error::SHA-1 mismatch for $url ($got)"; exit 1; }
}
fetch "https://upload.wikimedia.org/wikipedia/commons/a/a7/Adhan%2C_Great_Mosque_of_Mecca_-_Jan_21%2C_2013.webm" \
      818becd553dde887095641bd1c86549db44060bc .cache/makkah.webm
fetch "https://upload.wikimedia.org/wikipedia/commons/b/b1/Eid_al-Fitr_Fajr_azan_at_Malm%C3%B6_Mosque_-_19_August_2012.webm" \
      bc75d5cee271efb67f03d3f35474a9362fce103f .cache/fajr-malmo.webm
enc() { ffmpeg -nostdin -y -loglevel error -i "$1" -vn -ac 1 -ar 44100 -af "loudnorm=I=-16:TP=-1.5:LRA=11" -c:a libmp3lame -b:a 96k -map_metadata -1 "$2"; }
enc .cache/makkah.webm public/audio/adhan-makkah.mp3
enc .cache/fajr-malmo.webm public/audio/adhan-fajr.mp3
ls -l public/audio
