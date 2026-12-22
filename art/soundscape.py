"""Mountain stream, slow wind and a few far-off plucked notes, as a 60-second loop.

    python art/soundscape.py <out.m4a>

Everything is synthesised by ffmpeg, so there is nothing to license. Every
swell completes a whole number of cycles in 60 s and no note rings across
the end, so the loop has no audible seam.
"""

import subprocess
import sys

SECONDS = 60

# D minor pentatonic, low and middle register, like an open guqin string.
NOTES = [(3.0, 146.83), (11.5, 220.00), (12.4, 196.00), (24.0, 174.61),
         (33.5, 293.66), (34.6, 261.63), (45.0, 146.83), (51.5, 220.00)]


def pluck(t0: float, f: float) -> str:
    d = f"(t-{t0})"
    return (f"gte(t,{t0})*exp(-{d}*1.3)*(sin(2*PI*{f}*{d})"
            f"+0.45*sin(4*PI*{f}*{d})*exp(-{d}*2)+0.2*sin(6*PI*{f}*{d})*exp(-{d}*3))")


def graph() -> str:
    plucks = "+".join(pluck(t, f) for t, f in NOTES)
    return ";".join([
        f"anoisesrc=color=pink:amplitude=0.5:duration={SECONDS}:sample_rate=44100,"
        "highpass=f=350,lowpass=f=2600,"
        f"volume='0.55+0.22*sin(2*PI*t*8/{SECONDS})+0.12*sin(2*PI*t*22/{SECONDS})':eval=frame[stream]",
        f"anoisesrc=color=brown:amplitude=0.6:duration={SECONDS}:sample_rate=44100,lowpass=f=420,"
        f"volume='0.15+0.35*pow(sin(PI*t*3/{SECONDS}),2)':eval=frame[wind]",
        f"aevalsrc='0.14*({plucks})':s=44100:d={SECONDS},aecho=0.8:0.7:420:0.25[qin]",
        "[stream][wind][qin]amix=inputs=3:normalize=0,alimiter=limit=0.6,"
        f"afade=t=in:d=0.05,afade=t=out:st={SECONDS - 0.05}:d=0.05[out]",
    ])


if __name__ == "__main__":
    out = sys.argv[1] if len(sys.argv) > 1 else "soundscape.m4a"
    subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y",
                    "-filter_complex", graph(), "-map", "[out]",
                    "-ac", "1", "-c:a", "aac", "-b:a", "64k", out], check=True)
