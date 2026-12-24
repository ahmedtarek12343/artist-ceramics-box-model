# Style in numbers: YouTube Short 4uPyPBEwgyo

Source: https://www.youtube.com/shorts/4uPyPBEwgyo, fetched December 24, 2026 at 1080 x 1920, 30 frames a second, 54.2 seconds.
All 1,626 frames were extracted with FFmpeg (`ffmpeg -i video.mp4 -vf scale=540:960 fr/%05d.jpg`) and measured in Python;
four frames were also read at full size. Frames, the numbers as JSON and the check sheets are in `out/ref/4uPyPBEwgyo/`
(not in git). The caption band (58% to 72% of the height) is left out of every colour, light and stroke number.
Methods only: nothing here copies that creator's characters, designs or story.

## What the numbers say
- **Time:** 23 shots in 54.2 s, median 1.43 s a shot. Only 2 of the 22 joins are plain hard cuts; 19 are whip moves of
  about 0.6 s (the camera swings, the picture blurs, and it lands on the next place), so 22% of the film is spent
  travelling between shots. There are no dissolves and no fades. The last 10 s are the exception: one 7.97 s take.
- **Camera:** it is nearly still for only 2.5% of the film. Inside a shot it travels a median 26% of the frame height a
  second, and 11 of the 23 shots push in while they hold.
- **Colour:** a third of the picture is grey (stone, cloud, ground), a third orange and tan, and 17.5% green, the one
  loud colour, kept for the villain, his portals, shield and army. Saturation averages 45%, with the top tenth of the
  pixels over 81%. Purple and magenta together are 1.1%: a second character's colour used as a small accent.
- **Light:** one daylight sun for the whole film. Mean lightness 47.6 of 100, shadows open (0.23% of pixels are crushed
  black, 0.01% clipped white), the top half 1.28 times brighter than the bottom (sky over ground), no vignette (corners
  1.05 times the centre). The darkest tenth of the pixels is still 57% saturated: shadows are coloured, never grey.
- **Strokes:** no ink outlines. In four frames read at full size the shapes are separated by shading, light and colour
  only; the thin dark detail the measure finds (median 0.83% of a frame) is windows, railings and gaps in crowds. The
  only drawn stroke in the film is the caption's black outline, 8 px wide with a soft shadow to about 14 px.
- **Captions:** one white word at a time, 3.32 words a second, centred 65.4% down the frame, 2.6% of the height tall.

## How to read the numbers
- Roll is the least reliable camera number: it comes from the same fit as the zoom and picks up things that swing
  through the frame. Read it as "there is some tilt", never as an exact angle.
- Time: seconds from the start; a frame is 1/30 s.
- Colour: hex and sRGB 0 to 255. Saturation is HSV saturation in %. Hue shares are % of all pixels (pixels under 25% saturation count as grey). Colourfulness is the Hasler and Suesstrunk measure (0 grey, about 60 vivid, over 80 very vivid).
- Light: L is CIE lightness, 0 black to 100 white. Shadows are pixels under L 20, highlights over L 85. Top/bottom and left/right are ratios of mean L of the two halves (over 1 means the first half is brighter). Corners/centre under 1 means a vignette.
- Strokes: edge density is the % of pixels on a Canny edge (60/150) in the sharpest frame of the shot. Thin dark detail is the % of pixels that are darker than 18% grey, in a shape thinner than 14 px at 1080 wide, with lighter pixels on both sides: what an ink outline would be made of.
- Camera: speed is how far the picture travels, in % of the frame height a second (dense optical flow, median over the frame). Zoom is how many times bigger the picture got over the shot (over 1 is a push in). Net x and y are where the picture ended up, in % of the frame (picture right means the camera went left). Inside a whip the picture is too blurred to track, so whip speeds are lower bounds.

## The whole film
| | |
|---|---|
| Length | 54.2 s, 1626 frames at 30 fps |
| Shots (a held framing between two joins) | 23 |
| Joins | 22: 19 whip moves, 2 hard cuts, 1 flare into a hard cut, 0 dissolves, 0 fades |
| Joins a minute | 24.4 (one every 2.46 s) |
| Shot length | mean 1.83 s, median 1.43 s, shortest 0.57 s, longest 7.97 s |
| Share of the film spent inside joins | 22.4% |
| Whip length | mean 0.62 s (19 frames), median 18 frames, shortest 6, longest 34 |
| Camera speed, all frames | median 25.9% of the height a second, 90th percentile 102.3% |
| Frames where the camera is nearly still (under 3% a second) | 2.5% of the film; the longest such stretch is 0.87 s (the end card) |
| Mean colour | sRGB (116, 114, 87) |
| Saturation | mean 45.2%, 90th percentile 81.4% |
| Colourfulness | mean 67.6 (lowest shot 26.1, highest 114.7) |
| Warm share of the coloured pixels | 60.1% warm (red to yellow), 39.9% cool (green to purple) |
| Red over blue | 1.43 |
| Lightness | mean L 47.6, spread (std) 19.9, 5th percentile 16.7, median 47.2, 95th 82.3 |
| Shadows / highlights | 11.1% under L 20, 6.2% over L 85, 0.01% clipped white, 0.23% crushed black |
| Shadow saturation | 56.9% (the darkest tenth of the pixels) |
| Top / bottom, left / right, corners / centre | 1.28, 1.00, 1.05 |
| Glowing pixels (saturation over 55%, value over 92%) | mean 2.8%, highest shot 20.0% |
| Edge density | mean 9.3%, lowest 1.5%, highest 16.7% |
| Thin dark detail | mean 2.18%, median shot 0.83% |

Hue shares over the whole film (% of pixels): grey (saturation under 25%) 32.6, orange 30.1, green 17.5, blue 6.2, yellow 5.7, red 4.3, cyan 2.5, purple 0.7, magenta 0.4.

Camera move kinds, counted over the 23 shots (a shot can have more than one): push in 11, roll 11, pan right 10, pull out 7, tilt down 7, pan left 6, tilt up 3, drift 1.

## Time: every shot
| # | start s | end s | length s | frames | what the camera does | words shown |
|---|---|---|---|---|---|---|
| 1 | 0.00 | 0.57 | 0.57 | 17 | pull out, pan left, tilt down | 2 |
| 2 | 1.03 | 2.83 | 1.80 | 54 | push in, pan right, tilt down | 7 |
| 3 | 3.13 | 3.80 | 0.67 | 20 | push in, pan left | 4 |
| 4 | 3.83 | 4.60 | 0.77 | 23 | tilt down | 0 |
| 5 | 4.63 | 5.27 | 0.63 | 19 | pull out, pan left, tilt down | 1 |
| 6 | 6.30 | 8.73 | 2.43 | 73 | push in, tilt up, roll | 8 |
| 7 | 9.73 | 10.57 | 0.83 | 25 | pull out, pan right | 2 |
| 8 | 11.07 | 13.57 | 2.50 | 75 | push in, roll | 9 |
| 9 | 14.40 | 16.07 | 1.67 | 50 | roll | 5 |
| 10 | 16.60 | 18.83 | 2.23 | 67 | push in, roll | 8 |
| 11 | 19.47 | 20.23 | 0.77 | 23 | pull out, pan right, tilt down, roll | 3 |
| 12 | 20.50 | 22.13 | 1.63 | 49 | push in, pan left | 7 |
| 13 | 22.73 | 24.27 | 1.53 | 46 | pan left | 5 |
| 14 | 24.77 | 25.93 | 1.17 | 35 | pull out, pan left, tilt down, roll | 2 |
| 15 | 26.83 | 28.27 | 1.43 | 43 | push in, pan right, tilt up | 6 |
| 16 | 28.57 | 29.27 | 0.70 | 21 | pull out, tilt down | 3 |
| 17 | 29.70 | 31.10 | 1.40 | 42 | push in, pan right, roll | 3 |
| 18 | 31.30 | 33.93 | 2.63 | 79 | push in, pan right, tilt up, roll | 10 |
| 19 | 34.47 | 36.90 | 2.43 | 73 | push in, pan right, roll | 9 |
| 20 | 38.03 | 41.53 | 3.50 | 105 | pan right | 12 |
| 21 | 42.17 | 43.60 | 1.43 | 43 | push in, pan right, roll | 2 |
| 22 | 44.30 | 52.27 | 7.97 | 239 | pull out, pan right, roll | 25 |
| 23 | 52.87 | 54.20 | 1.33 | 40 | drift | 3 |

## Time: every join
| after shot | start s | length s | frames | kind | peak speed, % height a second | picture goes, degrees (0 right, 90 up) | zoom, times | lowest sharpness |
|---|---|---|---|---|---|---|---|---|
| 1 | 0.57 | 0.47 | 14 | whip | 223 | 90 | 0.39 | 12 |
| 2 | 2.83 | 0.30 | 9 | flare into a hard cut | 80 | -123 | 1.07 | 171 |
| 3 | 3.80 | 0.03 | 1 | hard cut | 14 | -3 | 1.00 | 515 |
| 4 | 4.60 | 0.03 | 1 | hard cut | 14 | 106 | 0.98 | 329 |
| 5 | 5.27 | 1.03 | 31 | whip | 221 | 115 | 1.17 | 11 |
| 6 | 8.73 | 1.00 | 30 | whip | 207 | -3 | 1.33 | 4 |
| 7 | 10.57 | 0.50 | 15 | whip | 210 | 180 | 0.86 | 10 |
| 8 | 13.57 | 0.83 | 25 | whip | 143 | -8 | 0.99 | 3 |
| 9 | 16.07 | 0.53 | 16 | whip | 194 | 9 | 0.82 | 3 |
| 10 | 18.83 | 0.63 | 19 | whip | 178 | -166 | 1.52 | 5 |
| 11 | 20.23 | 0.27 | 8 | whip | 123 | 5 | 0.90 | 21 |
| 12 | 22.13 | 0.60 | 18 | whip | 177 | 2 | 0.88 | 5 |
| 13 | 24.27 | 0.50 | 15 | whip | 168 | 167 | 0.62 | 21 |
| 14 | 25.93 | 0.90 | 27 | whip | 100 | -7 | 1.24 | 28 |
| 15 | 28.27 | 0.30 | 9 | whip | 182 | -65 | 1.20 | 1 |
| 16 | 29.27 | 0.43 | 13 | whip | 158 | 150 | 0.83 | 2 |
| 17 | 31.10 | 0.20 | 6 | whip | 112 | -144 | 1.04 | 130 |
| 18 | 33.93 | 0.53 | 16 | whip | 101 | -169 | 2.07 | 173 |
| 19 | 36.90 | 1.13 | 34 | whip | 229 | 178 | 0.93 | 7 |
| 20 | 41.53 | 0.63 | 19 | whip | 142 | -176 | 1.11 | 23 |
| 21 | 43.60 | 0.70 | 21 | whip | 99 | 168 | 0.71 | 122 |
| 22 | 52.27 | 0.60 | 18 | whip | 171 | -10 | 0.99 | 214 |

## Colour: every shot
| # | mean | palette, five colours with their share in % | saturation mean / p90 | colourful | warm % | R/B |
|---|---|---|---|---|---|---|
| 1 | #696749 | #92A1AD 34 #101713 25 #986A0A 18 #353C2B 16 #E8CA36 7 | 47.2 / 100.0 | 84.5 | 47.1 | 1.45 |
| 2 | #6F7E72 | #719BB7 38 #525041 20 #A7783F 14 #192118 14 #C5DB8D 14 | 46.6 / 76.5 | 78.7 | 30.3 | 0.98 |
| 3 | #846656 | #31373C 38 #B84237 18 #DDD1AF 16 #D78562 15 #5E7C53 13 | 42.7 / 72.2 | 83.7 | 51.6 | 1.54 |
| 4 | #B8895F | #F7DD8A 25 #E09C66 23 #817962 19 #524340 18 #CF5039 16 | 47.6 / 74.9 | 93.7 | 86.3 | 1.93 |
| 5 | #897454 | #7D5E3D 33 #444041 28 #D9D48D 16 #D9804D 12 #91A48F 11 | 43.8 / 73.3 | 75.1 | 75.0 | 1.62 |
| 6 | #6D6249 | #86663F 33 #5C4E4B 31 #322D2B 20 #B3A694 9 #99DA68 7 | 42.7 / 73.7 | 64.5 | 80.6 | 1.49 |
| 7 | #6D6B5A | #495A58 29 #A7B2B1 20 #715C27 18 #3A332D 17 #8E7C5C 16 | 33.8 / 68.6 | 44.8 | 74.7 | 1.21 |
| 8 | #6C6D55 | #72612A 33 #362F22 22 #9AA9AB 18 #4F5868 17 #B5D396 10 | 42.8 / 78.0 | 56.2 | 69.4 | 1.28 |
| 9 | #729A79 | #95B0BA 30 #67A656 25 #4D7E43 21 #3A4F4A 13 #C9D2C2 11 | 39.6 / 67.8 | 63.1 | 8.1 | 0.94 |
| 10 | #878877 | #735E3D 35 #849FAE 28 #C5C6BE 23 #8B9743 8 #322D24 7 | 35.3 / 74.5 | 57.2 | 63.2 | 1.13 |
| 11 | #B29A89 | #CAA385 36 #A68673 20 #D9C8B6 17 #686064 15 #99A4A9 13 | 24.9 / 38.0 | 43.8 | 98.8 | 1.3 |
| 12 | #91857E | #736666 37 #8F959C 23 #CBBBAB 17 #B8957B 17 #32362B 6 | 20.5 / 37.3 | 38.7 | 87.6 | 1.15 |
| 13 | #6A555F | #B0ACAE 29 #6A636D 26 #280C2D 18 #6E161B 16 #263A2B 12 | 45.2 / 94.9 | 59.2 | 52.4 | 1.12 |
| 14 | #574F4A | #2A2D29 32 #484C5E 27 #725934 21 #B28559 11 #827894 10 | 40.9 / 70.6 | 53.3 | 53.4 | 1.19 |
| 15 | #586157 | #252E1D 35 #4E5260 22 #93A5AB 19 #5C5C32 16 #D5CDBD 9 | 42.3 / 94.5 | 42.3 | 44.5 | 1.02 |
| 16 | #929CA2 | #ACB7BA 40 #92A1AD 33 #36434F 12 #5A626E 8 #DCD3C1 7 | 15.0 / 34.1 | 26.1 | 4.9 | 0.91 |
| 17 | #8E8142 | #49463B 32 #F7C53C 24 #AF5C2B 17 #3F9228 14 #AEB4AE 13 | 59.5 / 92.5 | 114.7 | 64.2 | 2.15 |
| 18 | #746D39 | #5B4C3C 29 #2F2A22 19 #F3CE63 19 #A36B41 17 #3A8C2B 16 | 57.1 / 89.4 | 97.7 | 63.0 | 2.02 |
| 19 | #BFB7A4 | #EBE5D2 43 #BBC3B8 25 #7A9397 12 #BA7435 12 #382E2B 8 | 24.9 / 71.4 | 56.6 | 61.9 | 1.16 |
| 20 | #60614E | #453C31 27 #746452 25 #ABAFAC 23 #2E1C16 16 #238224 9 | 39.8 / 91.8 | 55.1 | 71.3 | 1.22 |
| 21 | #506C4D | #A2AEAB 29 #46391F 25 #064A16 23 #207B2E 14 #676763 9 | 51.4 / 97.6 | 57.4 | 35.5 | 1.05 |
| 22 | #626135 | #9E723E 27 #22311D 27 #69503A 24 #267F2F 14 #E3D27B 8 | 60.1 / 94.5 | 80.3 | 61.2 | 1.83 |
| 23 | #625636 | #37442D 24 #8F5322 23 #938243 21 #1E1911 20 #AAB5AE 11 | 63.2 / 100.0 | 81.6 | 64.5 | 1.81 |

Hue shares per shot (% of pixels):

| # | red | orange | yellow | green | cyan | blue | purple | magenta | grey |
|---|---|---|---|---|---|---|---|---|---|
| 1 | 1 | 22 | 7 | 18 | 5 | 11 | 0 | 0 | 36 |
| 2 | 4 | 15 | 5 | 22 | 6 | 26 | 0 | 0 | 22 |
| 3 | 23 | 13 | 2 | 14 | 1 | 22 | 0 | 1 | 24 |
| 4 | 24 | 37 | 11 | 8 | 1 | 3 | 0 | 0 | 18 |
| 5 | 5 | 45 | 4 | 11 | 2 | 5 | 0 | 0 | 27 |
| 6 | 3 | 48 | 4 | 8 | 0 | 5 | 0 | 0 | 31 |
| 7 | 1 | 31 | 6 | 2 | 7 | 4 | 0 | 0 | 49 |
| 8 | 0 | 27 | 21 | 6 | 5 | 10 | 0 | 0 | 31 |
| 9 | 0 | 0 | 4 | 46 | 10 | 4 | 0 | 0 | 34 |
| 10 | 1 | 24 | 9 | 7 | 4 | 9 | 0 | 0 | 46 |
| 11 | 1 | 58 | 0 | 0 | 0 | 0 | 0 | 0 | 40 |
| 12 | 2 | 26 | 1 | 3 | 0 | 0 | 1 | 0 | 67 |
| 13 | 21 | 3 | 0 | 6 | 4 | 6 | 13 | 6 | 42 |
| 14 | 3 | 32 | 2 | 10 | 0 | 20 | 3 | 1 | 30 |
| 15 | 2 | 26 | 2 | 21 | 4 | 11 | 1 | 0 | 32 |
| 16 | 0 | 0 | 0 | 1 | 1 | 14 | 0 | 0 | 82 |
| 17 | 4 | 31 | 13 | 22 | 2 | 4 | 0 | 0 | 24 |
| 18 | 6 | 32 | 10 | 24 | 0 | 4 | 0 | 1 | 22 |
| 19 | 0 | 17 | 0 | 2 | 5 | 4 | 0 | 0 | 71 |
| 20 | 6 | 36 | 1 | 12 | 3 | 2 | 0 | 0 | 39 |
| 21 | 0 | 20 | 3 | 40 | 0 | 2 | 0 | 0 | 34 |
| 22 | 4 | 43 | 6 | 31 | 0 | 2 | 0 | 0 | 13 |
| 23 | 10 | 42 | 2 | 22 | 2 | 5 | 0 | 0 | 15 |

## Light: every shot
| # | L mean | L std | L p5 / p50 / p95 | shadows % | highlights % | clipped % | shadow tint | highlight tint | shadow sat % | top/bottom | left/right | corners/centre | glow % |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 42.4 | 26.4 | 2.5 / 48.0 / 78.8 | 30.0 | 2.7 | 0.0 | #0A090A | #DAC86F | 33.5 | 1.46 | 0.97 | 1.29 | 4.4 |
| 2 | 51.4 | 22.7 | 8.8 / 55.9 / 88.7 | 11.4 | 6.8 | 0.0 | #101A11 | #D0E59C | 68.7 | 1.3 | 0.9 | 0.75 | 1.6 |
| 3 | 46.2 | 23.0 | 16.2 / 44.1 / 90.0 | 7.7 | 7.7 | 0.0 | #23272A | #F0DFC2 | 41.0 | 1.04 | 1.01 | 0.56 | 3.4 |
| 4 | 61.0 | 21.3 | 27.0 / 59.9 / 95.0 | 1.3 | 17.3 | 0.0 | #43393B | #FDF3A1 | 36.3 | 1.02 | 0.96 | 0.42 | 19.5 |
| 5 | 49.8 | 20.6 | 21.9 / 44.6 / 86.8 | 3.4 | 6.5 | 0.0 | #35312D | #E5DE97 | 39.5 | 1.33 | 0.9 | 0.68 | 6.8 |
| 6 | 41.8 | 18.5 | 15.7 / 39.1 / 80.9 | 9.9 | 3.4 | 0.0 | #28231E | #AED388 | 46.6 | 0.99 | 0.83 | 0.55 | 1.2 |
| 7 | 44.6 | 17.0 | 20.3 / 41.4 / 76.2 | 4.7 | 0.6 | 0.0 | #352D24 | #BABFB9 | 45.0 | 1.17 | 1.01 | 1.27 | 0.2 |
| 8 | 45.0 | 20.7 | 16.4 / 40.7 / 82.8 | 10.3 | 3.6 | 0.0 | #2A251B | #C4D3AD | 48.7 | 1.0 | 0.88 | 1.19 | 0.3 |
| 9 | 60.1 | 15.9 | 29.9 / 62.7 / 83.6 | 0.5 | 3.8 | 0.0 | #2A493B | #C9D4C1 | 58.1 | 1.28 | 0.99 | 0.97 | 0.2 |
| 10 | 56.2 | 18.7 | 23.1 / 59.2 / 83.5 | 4.0 | 2.6 | 0.0 | #3D3425 | #D4D2C2 | 53.8 | 1.36 | 1.02 | 0.98 | 0.1 |
| 11 | 65.0 | 12.8 | 40.4 / 67.0 / 82.5 | 0.2 | 3.7 | 0.0 | #625A5F | #E3D1BC | 14.0 | 0.92 | 1.12 | 0.9 | 0.0 |
| 12 | 56.2 | 15.4 | 31.2 / 58.1 / 79.1 | 2.2 | 1.5 | 0.0 | #43423B | #D4C5B2 | 36.6 | 0.88 | 0.86 | 1.24 | 0.0 |
| 13 | 39.1 | 24.1 | 4.5 / 36.8 / 77.5 | 27.3 | 1.8 | 0.01 | #1D0522 | #CDC4BC | 86.0 | 2.39 | 1.18 | 1.54 | 0.1 |
| 14 | 34.4 | 14.9 | 13.6 / 33.4 / 59.8 | 20.6 | 0.4 | 0.0 | #1E2124 | #B38E7D | 40.8 | 1.2 | 0.91 | 0.85 | 0.1 |
| 15 | 39.8 | 22.4 | 12.7 / 33.8 / 81.2 | 22.8 | 3.3 | 0.0 | #142112 | #D0CBBE | 74.8 | 2.17 | 1.18 | 1.56 | 0.0 |
| 16 | 63.5 | 16.8 | 28.7 / 68.9 / 80.7 | 1.4 | 2.7 | 0.0 | #33404B | #D3CDBF | 40.9 | 1.21 | 1.06 | 0.69 | 0.1 |
| 17 | 54.4 | 22.5 | 20.8 / 51.9 / 90.4 | 4.4 | 10.9 | 0.0 | #27301C | #FAE660 | 66.4 | 0.94 | 0.87 | 0.88 | 20.0 |
| 18 | 45.8 | 23.2 | 13.7 / 41.3 / 91.3 | 11.1 | 9.3 | 0.0 | #221F1C | #F6E67E | 51.1 | 1.22 | 0.74 | 0.62 | 11.0 |
| 19 | 74.3 | 21.7 | 24.6 / 81.9 / 95.6 | 4.3 | 42.4 | 0.0 | #42352A | #FBF2DD | 54.6 | 1.55 | 1.02 | 0.5 | 0.5 |
| 20 | 40.5 | 20.8 | 11.6 / 39.2 / 76.0 | 17.3 | 0.2 | 0.0 | #26130F | #BCBEB6 | 62.6 | 1.81 | 1.04 | 1.45 | 0.1 |
| 21 | 43.0 | 19.8 | 20.3 / 36.9 / 76.6 | 4.4 | 1.0 | 0.0 | #203310 | #BCC3B4 | 78.5 | 1.62 | 0.96 | 1.54 | 0.0 |
| 22 | 40.8 | 18.9 | 12.4 / 40.6 / 81.1 | 14.0 | 4.0 | 0.01 | #142116 | #D1C671 | 63.9 | 1.01 | 1.17 | 1.23 | 3.3 |
| 23 | 37.8 | 20.9 | 3.5 / 38.1 / 72.9 | 23.3 | 1.2 | 0.12 | #080E09 | #B3BAA8 | 68.1 | 0.87 | 1.16 | 1.31 | 1.1 |

## Strokes: every shot (measured on its sharpest frame)
| # | frame | edge density % | mean gradient | detail (Laplacian variance) | thin dark detail % | its width, px at 1080 | pixels under 18% grey % |
|---|---|---|---|---|---|---|---|
| 1 | 14 | 2.8 | 22.1 | 338 | 0.51 | 3.8 | 22.4 |
| 2 | 81 | 5.4 | 42.2 | 759 | 0.57 | 3.8 | 9.5 |
| 3 | 113 | 12.4 | 74.2 | 2614 | 1.58 | 3.8 | 4.4 |
| 4 | 117 | 6.1 | 45.7 | 1160 | 0.46 | 3.8 | 1.6 |
| 5 | 145 | 7.9 | 43.0 | 514 | 0.57 | 3.8 | 2.5 |
| 6 | 220 | 13.0 | 66.1 | 935 | 2.63 | 3.8 | 9.9 |
| 7 | 301 | 12.0 | 47.9 | 236 | 1.4 | 3.8 | 4.3 |
| 8 | 403 | 12.0 | 46.6 | 916 | 0.83 | 3.8 | 13.7 |
| 9 | 461 | 5.4 | 29.2 | 207 | 0.18 | 3.8 | 0.4 |
| 10 | 503 | 4.8 | 30.5 | 282 | 0.4 | 3.8 | 1.2 |
| 11 | 604 | 3.4 | 29.1 | 146 | 0.1 | 3.8 | 0.4 |
| 12 | 661 | 7.7 | 40.8 | 495 | 0.56 | 3.8 | 1.4 |
| 13 | 717 | 5.0 | 35.3 | 484 | 0.76 | 3.8 | 40.0 |
| 14 | 765 | 12.3 | 57.8 | 745 | 3.69 | 3.8 | 22.5 |
| 15 | 838 | 9.7 | 46.0 | 758 | 3.13 | 3.8 | 32.3 |
| 16 | 864 | 1.5 | 13.0 | 3 | 0.12 | 5.5 | 0.4 |
| 17 | 929 | 8.9 | 55.3 | 1003 | 2.66 | 3.8 | 11.2 |
| 18 | 1003 | 12.7 | 82.2 | 2880 | 5.24 | 3.8 | 17.6 |
| 19 | 1037 | 5.4 | 40.9 | 849 | 0.49 | 3.8 | 13.8 |
| 20 | 1179 | 7.7 | 39.1 | 432 | 1.62 | 3.8 | 17.1 |
| 21 | 1270 | 5.2 | 31.7 | 452 | 1.49 | 3.8 | 10.1 |
| 22 | 1354 | 12.8 | 74.5 | 1954 | 4.61 | 3.8 | 19.1 |
| 23 | 1624 | 16.7 | 79.6 | 1904 | 2.59 | 3.8 | 26.1 |

## Camera: every shot
| # | kind | mean speed, % height a second | peak speed | picture net x % | net y % | zoom, times | zoom rate, % a second | roll, degrees | jitter, % a frame | blur (median sharpness / sharpest) |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | pull out, pan left, tilt down | 26.8 | 56 | 9.6 | -8.1 | 0.74 | -41.8 | -4.3 | 0.64 | 0.44 |
| 2 | push in, pan right, tilt down | 21.9 | 49 | -12.8 | -11.9 | 1.15 | 7.9 | 5.2 | 0.19 | 0.63 |
| 3 | push in, pan left | 13.8 | 21 | 5.5 | 3.3 | 1.26 | 40.9 | 3.8 | 0.08 | 0.53 |
| 4 | tilt down | 18.1 | 32 | 0.4 | -7.8 | 1.0 | -0.3 | -2.0 | 0.77 | 0.41 |
| 5 | pull out, pan left, tilt down | 52.0 | 115 | 29.5 | -19.9 | 0.32 | -83.5 | 3.8 | 0.8 | 0.56 |
| 6 | push in, tilt up, roll | 29.4 | 83 | -2.5 | 57.9 | 6.51 | 115.9 | 62.9 | 0.34 | 0.4 |
| 7 | pull out, pan right | 19.1 | 62 | -12.6 | 0.2 | 0.96 | -5.2 | -8.1 | 0.22 | 0.71 |
| 8 | push in, roll | 15.0 | 40 | 14.4 | -6.3 | 1.45 | 16.0 | -33.0 | 0.18 | 0.26 |
| 9 | roll | 9.9 | 52 | -3.0 | -2.0 | 1.01 | 0.8 | 15.1 | 0.05 | 0.77 |
| 10 | push in, roll | 27.0 | 62 | 4.8 | 8.8 | 1.21 | 8.8 | 54.1 | 0.31 | 0.42 |
| 11 | pull out, pan right, tilt down, roll | 38.1 | 56 | -17.4 | -10.9 | 0.9 | -12.5 | 16.2 | 0.75 | 0.53 |
| 12 | push in, pan left | 28.4 | 75 | 19.1 | 6.7 | 1.55 | 30.7 | 1.4 | 0.98 | 0.3 |
| 13 | pan left | 37.2 | 92 | 24.8 | -6.8 | 0.96 | -2.8 | 9.8 | 0.52 | 0.43 |
| 14 | pull out, pan left, tilt down, roll | 20.3 | 55 | 47.4 | -8.0 | 0.84 | -13.8 | -19.2 | 0.14 | 0.67 |
| 15 | push in, pan right, tilt up | 20.6 | 56 | -32.9 | 11.7 | 1.45 | 29.8 | 0.1 | 0.18 | 0.6 |
| 16 | pull out, tilt down | 18.2 | 41 | -3.6 | -7.3 | 0.9 | -13.6 | 1.6 | 0.15 | 0.9 |
| 17 | push in, pan right, roll | 40.3 | 114 | -24.6 | 1.9 | 2.21 | 76.4 | -26.1 | 0.56 | 0.26 |
| 18 | push in, pan right, tilt up, roll | 27.6 | 46 | -95.5 | 102.3 | 19.03 | 206.1 | 24.3 | 0.44 | 0.21 |
| 19 | push in, pan right, roll | 39.1 | 187 | -58.1 | -1.6 | 1.28 | 10.7 | -23.9 | 0.37 | 0.3 |
| 20 | pan right | 11.5 | 83 | -21.5 | 8.7 | 1.11 | 3.0 | 6.1 | 0.11 | 0.53 |
| 21 | push in, pan right, roll | 25.3 | 54 | -39.5 | 2.1 | 1.08 | 5.8 | -36.5 | 0.12 | 0.74 |
| 22 | pull out, pan right, roll | 24.7 | 107 | -101.4 | -27.4 | 0.72 | -4.1 | -22.1 | 0.45 | 0.36 |
| 23 | drift | 9.1 | 54 | -1.9 | 2.7 | 1.0 | 0.1 | -6.5 | 0.46 | 0.66 |

## Captions
| | |
|---|---|
| Frames with a caption | 99.1% |
| Words on screen at once | 1 |
| Word changes | 180 in 54.2 s: 3.32 a second, median 0.27 s a word |
| Centre | 65.4% down the frame, centred left to right |
| Letter height | 2.6% of the frame height (50 px at 1920 high) |
| Word width | median 21.3% of the frame width, 90th percentile 37.2% |
| Letters | white (255, 255, 255) bold capitals, no colour change on any word; stem about 16 px at 1080 wide |
| Outline | solid black for 8 px from the letter, then a soft shadow that fades out by about 14 px (measured on frame 1440, the cleanest; at 1080 wide) |
| Other text | a red "Subscribe for more" pill from 51.5 s to the end, at 26% down, about 26% of the width |

## Round two: the owner's references (December 24, 2026)

The owner: "use these for env and 3D and lighting and stuff and use this one for the models and characters". So the
first Short above (4uPyPBEwgyo) is no longer the target for places or for people; it stays here for its timing and camera.

- **Places, 3D and light:** vg13G_cCLeI (a bus on a bridge at dusk), RJ-2NNzBU-8 (a snowy shop street), aP8I7gClBkw
  (a cinema and control room in flat neon shapes), gCGnqixxNIA (a gold-rush town and mountain).
- **Models and characters:** fdsiVtIq0nE and OOpvjxjAWfc. Both are this channel's own earlier Shorts (the paper bag
  one and Superman against the Sentry): flat 2D comic cards with ink outlines, standing in a 3D world.

All six were fetched at 1080 x 1920, every frame extracted with FFmpeg at 30 a second and measured the same way as the
first one. The per-shot numbers of each are in `out/ref/<id>/style.json`. Methods only, never their characters or designs.

| | vg13G_cCLeI | RJ-2NNzBU-8 | aP8I7gClBkw | gCGnqixxNIA | fdsiVtIq0nE | OOpvjxjAWfc | 4uPyPBEwgyo |
|---|---|---|---|---|---|---|---|
| length s | 62.77 | 60.0 | 73.0 | 75.63 | 34.3 | 24.43 | 54.2 |
| shots | 22 | 22 | 16 | 13 | 17 | 15 | 23 |
| joins: whip / hard cut / other | 4 / 10 / 7 | 1 / 14 / 6 | 0 / 15 / 0 | 3 / 5 / 4 | 4 / 8 / 4 | 0 / 12 / 2 | 19 / 2 / 1 |
| shot length s, median (min to max) | 2.05 (0.37 to 11.27) | 2.25 (0.5 to 6.97) | 3.75 (1.17 to 12.03) | 2.47 (0.5 to 18.4) | 1.13 (0.3 to 6.53) | 1.13 (0.43 to 3.77) | 1.43 (0.57 to 7.97) |
| whip length, frames (median) | 14 | 12 | none | 7 | 5 | none | 18 |
| time inside joins % | 7.6 | 5.6 | 0.7 | 2.3 | 6.0 | 3.7 | 22.4 |
| camera speed, % height a second, median / p90 | 13.0 / 67.4 | 21.4 / 55.6 | 4.4 / 13.4 | 2.4 / 49.8 | 6.1 / 62.5 | 7.9 / 40.0 | 25.9 / 102.3 |
| camera nearly still, % of film | 9.2 | 2.4 | 36.3 | 56.5 | 28.7 | 10.8 | 2.5 |
| L mean / std | 40.4 / 22.1 | 40.2 / 24.7 | 31.2 / 23.7 | 46.9 / 23.1 | 46.2 / 19.5 | 28.7 / 26.9 | 47.6 / 19.9 |
| L p5 / p50 / p95 | 9.7 / 37.7 / 80.2 | 4.9 / 37.5 / 86.0 | 7.6 / 24.3 / 79.8 | 10.7 / 45.8 / 87.5 | 9.2 / 48.8 / 75.0 | 2.9 / 18.2 / 79.0 | 16.7 / 47.2 / 82.3 |
| shadows % (L<20) / highlights % (L>85) | 21.1 / 4.8 | 29.7 / 6.5 | 46.5 / 10.5 | 18.2 / 9.7 | 13.3 / 2.2 | 52.8 / 3.8 | 11.1 / 6.2 |
| crushed black % / clipped white % | 0.10 / 0.53 | 2.95 / 0.48 | 0.03 / 0.37 | 0.58 / 0.62 | 0.17 / 0.08 | 0.05 / 0.81 | 0.23 / 0.01 |
| shadow saturation % | 43.5 | 67.4 | 66.5 | 59.5 | 83.7 | 79.1 | 56.9 |
| top/bottom, corners/centre | 1.54, 0.75 | 1.40, 0.96 | 1.08, 0.57 | 1.17, 0.85 | 1.17, 1.05 | 0.60, 0.71 | 1.28, 1.05 |
| glow % | 0.2 | 1.2 | 1.8 | 1.2 | 0.4 | 1.6 | 2.8 |
| saturation mean / p90 | 41.0 / 68.5 | 43.1 / 83.4 | 56.0 / 81.8 | 35.3 / 59.8 | 49.6 / 95.9 | 52.4 / 85.8 | 45.2 / 81.4 |
| colourfulness | 55.1 | 58.4 | 61.8 | 51.1 | 71.1 | 54.1 | 67.6 |
| warm % of coloured | 64.4 | 57.0 | 24.1 | 74.2 | 19.9 | 21.0 | 60.1 |
| red over blue | 1.25 | 1.28 | 0.76 | 1.18 | 0.73 | 0.95 | 1.43 |
| hues %: grey / red / orange / yellow / green / cyan / blue / purple+magenta | 26 / 16 / 29 / 3 / 1 / 0 / 23 / 3 | 36 / 15 / 18 / 3 / 5 / 3 / 16 / 4 | 15 / 3 / 3 / 2 / 2 / 4 / 50 / 20 | 34 / 15 / 22 / 5 / 3 / 0 / 12 / 8 | 25 / 4 / 7 / 1 / 0 / 2 / 58 / 2 | 31 / 3 / 8 / 3 / 0 / 0 / 52 / 2 | 33 / 4 / 30 / 6 / 17 / 3 / 6 / 1 |
| edge density % | 8.8 | 14.4 | 7.1 | 18.8 | 6.5 | 5.8 | 9.3 |
| detail (Laplacian variance), median shot | 957 | 2295 | 1681 | 4067 | 319 | 375 | 745 |
| thin dark detail % | 2.46 | 5.26 | 3.16 | 3.26 | 2.11 | 0.95 | 2.18 |
| caption: words a second, centre y %, letter height % | 2.39, 67.2, 8.85 | 2.77, 62.9, 10.02 | 0.95, 61.8, 8.32 | 3.85, 70.3, 9.9 | 0.0, nan, nan | 4.75, 70.4, 3.23 | 3.32, 65.4, 2.6 |

The last column is the first Short, for comparison. Caption numbers are rough for these six: their captions sit in the
same band but are several words long, and one of them (fdsiVtIq0nE) puts its words lower, outside the band measured.

### What the four say about places and light
- **Dark base, bright accents.** Mean lightness 31 to 47 (three of the four under 41), with the darkest 5% of pixels at
  L 5 to 11 and the brightest 5% at L 80 to 87. Between 18% and 46% of every frame is deep shadow (under L 20) and 5% to
  10% is highlight (over L 85). The first Short had 11% shadow.
- **A warm light against a cool world.** In the three outdoor films 57% to 74% of the coloured pixels are warm (lamps,
  lit brick, wood, ground) and 12% to 23% of the picture is blue (sky, snow shadow, water). Shadows keep their colour:
  the darkest tenth of the pixels is 43% to 67% saturated.
- **Red is the accent** in three of the four: 15% to 16% of the picture (a bus, brick, a vest, a top hat's band).
- **A vignette.** Corners are 0.57 to 0.96 times as bright as the centre (the first Short had none, 1.05), and the top
  half is 1.08 to 1.54 times brighter than the bottom.
- **Detail everywhere.** Edge density 7% to 19% and a detail score (Laplacian variance) of 957 to 4067 in the median
  shot, against 745 for the first Short and 197 for our first C++ frame. By eye: every brick, cobble, plank and rivet
  is modelled or textured, the ground is wet or snowy and mirrors the lamps, lamps bloom, far things are soft (depth
  of field) and hazed, and no part of the frame is empty.
- **A slower camera and plain cuts.** Median camera travel 2% to 21% of the frame height a second (26% in the first
  Short); 44 of the 69 joins in the four films are hard cuts and 8 are whips; the median shot is 2.0 to 3.8 s.

### What the two say about characters
- **Flat cards with ink.** Each figure is a flat drawing: a black outline round the whole silhouette, 8 to 10 px wide
  at 1080 when the figure fills the frame (measured on three frames of fdsiVtIq0nE), and thinner lines inside it, 4 to
  5 px, for folds, the jaw, the emblem and the fingers.
- **Two or three flat tones a colour.** A base, one darker shape on the side away from the light and one lighter streak
  along a limb. No gradients across the body, no 3D shading.
- **A face that is drawn.** Big eyes with lids and brows, a mouth line, a jaw; the masked one acts with the shape of
  his eye holes. Heads are large: about 4.5 to 6.5 heads tall.
- **The card lives in the 3D world.** It throws a shadow on the ground, stands at a depth, and is covered by things in
  front of it, but it is never shaded like a solid.
- **Their films are colder and darker than the four:** 52% to 58% of the picture is blue, 20% warm, mean lightness 29
  to 46. The place references above replace that part.

### Our test frame against them (`stylecpp/frame2.cpp`, December 24, 2026)

One frame drawn in plain C++ to the numbers above: Doom and two guards as flat inked cards on a wet, lamp-lit castle
street at dusk. Measured the same way (ours | the bridge | the gold town | the shop street | our paper bag frame):

| measure | ours | bridge | town | street | bag |
|---|---|---|---|---|---|
| mean lightness L | 44.0 | 33.2 | 52.9 | 50.8 | 41.9 |
| contrast (L std) | 18.4 | 17.3 | 26.7 | 24.0 | 19.1 |
| L p5 / p50 / p95 | 13 / 41 / 80 | 12 / 31 / 64 | 10 / 50 / 95 | 9 / 50 / 90 | 2 / 44 / 71 |
| deep shadow % | 8.7 | 27.2 | 9.4 | 13.5 | 14.2 |
| highlight % | 2.3 | 0.7 | 16.0 | 9.3 | 0.4 |
| saturation mean % | 51.0 | 37.6 | 28.6 | 36.1 | 61.3 |
| grey % of the picture | 5.6 | 20.1 | 47.4 | 44.9 | 30.4 |
| warm % of coloured | 49.0 | 35.8 | 90.7 | 47.2 | 40.4 |
| corners / centre | 0.66 | 0.70 | 1.29 | 1.10 | 1.12 |
| edge density % | 9.1 | 4.9 | 17.6 | 12.3 | 10.0 |
| detail (Laplacian variance) | 294 | 316 | 3244 | 739 | 1351 |
| thin dark detail % | 2.76 | 0.87 | 4.62 | 3.46 | 3.10 |

Where ours is still off: too little grey (5.6% against 20% to 47%: every surface of ours is coloured, theirs are mostly
worn neutral stone, wood and snow with colour on a few things), too little deep shadow and highlight in the same frame,
and a detail score at the bottom of their range (the bridge frame is motion-blurred; the two sharp ones have 2.5 to 11
times ours). The card's ink is 4 px at 1080 with the figure at 38% of the frame height, which is the references' 8 to
10 px at full height.

