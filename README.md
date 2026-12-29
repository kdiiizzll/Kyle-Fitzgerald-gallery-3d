# The Gallery of Kyle Fitzgerald in 3D

A gallery you can walk through on a Meta Quest headset, or on any computer or phone. Four halls lead into one another: the Entrance Hall, the Gospel Gallery, the Hall of Judgement and the Paris Salon.

**Visit:** https://kdiiizzll.github.io/Kyle-Fitzgerald-gallery-3d/

On a Quest, open that address in the headset's browser and press **Enter in VR**. Or open it on a phone or computer and press **Send to my Quest**.

The Entrance Hall has a record player, and its music follows you through all four halls. In a headset, take a record from the stand and lay it on the turntable; on a screen, click a record.

In the middle of the Entrance Hall stands a marble fountain with a statue of Jesus. Water spills from the bowl into the pool, twelve jets rise around it, and John 4:14 runs around the pool in gold. You hear the water as you come near; muting the music mutes it too.

By the entrance stands a welcome desk with a guest book and a fountain pen. In a headset, take the pen with a squeeze (or pinch it with a bare hand), write your name on the line, and press "I am finished" on the brass plate or squeeze again. On a screen, click the book and write with the mouse or a finger. The name settles onto its line with the date; "Take it out" removes it again.

At the far end, beneath *Joseph's First Message*, a leather King James Bible rests on a velvet-lined stand of walnut, marble and gold. In a headset, reach out and squeeze to take it: it grows to an easy reading size and stays in your hand as you walk, from hall to hall, and another squeeze sends it back. Turn its pages with your other hand: take a page by its edge and carry it over, or point and tap, and hold to leaf quickly. Touch a book in the contents to turn to it, and touch the red ribbon to come back to the contents. On a screen, click the Bible, then click or drag its pages.

In a headset you can use the controllers or your bare hands, and change between them at any time: put the controllers down, or pick them up again. The Bible stays in your hand when you change; a record goes back to its place. With bare hands, point and pinch to choose; pinch and pull to walk (left hand) or turn (right hand); grab the records and the Bible; swipe the pages with a finger; and look into your open palm for the lights, the music and your height. On your left wrist is a gold watch that shows the real time, day and date.

Every painting has a brass nameplate beneath it and a reading stand beside it, with its description and scripture. Point at a stand and pull the trigger (or click it) to step up and read. The benches work the same way: point at one to sit down facing a painting, and walk or jump to get up.

- `art/` holds the paintings.
- `halls/` holds the halls: their shapes, their surfaces and their light, all worked out beforehand so a headset can draw them smoothly. Each `-day.bin` file there holds the daylight that `tools/daylight.html` traced through that hall. The `outside-` pictures there are the valley and the clouds, painted by `tools/outside.html`.
- `music/` holds the six records: Bach's Prelude in C and "Jesu, Joy of Man's Desiring", Pachelbel's Canon in D, "Amazing Grace", and two pieces made for the gallery, "Lamplight" and "Candle Prayer".
- `bible/` holds the whole King James Bible (the 1769 text, public domain, from the open-bibles collection), already set in large print into 3,720 pages. After changing the sizes in `js/pages.js`, run `tools/bible.html` from a local server that can save files to set it again.
- `hands/` holds the hand models, from the WebXR Input Profiles project, and the licenses for them and for the hand poses (MIT).
- `js/hall.js` shows a hall, `js/outside.js` shows the world outside it (the valley, the drifting clouds and the birds), `js/sky.js` sets the sun and the sky colours and works out the sunbeams, the limestone and the dust in the air, `js/main.js` handles moving around and the doors, `js/hands.js` moves the visitor's hands and arms (it works out where each elbow must be) and draws the sleeves, `js/skin.js` works out the skin (folds, palm lines, veins, fingerprints and nails) once, when the gallery opens, `js/watch.js` builds the watch, `js/holdposes.js` holds the shape of a hand on a controller (measured by Meta), `js/hold.js` builds the stand for the Bible, `js/palm.js` is the panel beside an open palm, `js/labels.js` makes the nameplates and the reading stands and holds their words, `js/cards.js` letters the cards that appear in the air, `js/gramophone.js` builds the record player and its records, `js/music.js` plays the music, `js/bible.js` builds the Bible and its stand and turns the leaves, `js/pages.js` prints the pages.
- `js/garden.js` is the garden outside the Entrance Hall's windows: a terrace with cypresses, olive trees, roses, lilies, lavender and a balustrade, and climbing roses round each window. Its leaves and flowers are the little sprigs in `halls/garden.webp`, grown by `tools/garden.html`.
- `js/welcome.js` is the welcome desk with its chair and lamp, and the way round it; `js/guestbook.js` is the guest book, the pen and the ink. Names are kept in the visitor's own browser, so each device has its own book. The `store` at the top of `js/guestbook.js` is the only place that reads and saves them.
- `js/fountain.js` is the fountain's water, its verse and its sound. Its marble and the statue are part of the Entrance Hall itself (`halls/entrance.bin`), so the hall's light falls on them.
- `js/cat.js` is the black cat: where it goes and what it does (strolling, washing, stretching, pouncing, sunbathing, looking at paintings, sleeping on the benches, watching the birds from the window sill, greeting visitors, following them through the doors, being stroked). `js/catbody.js` draws it (fur, eyes, whiskers, collar, shadow) and turns a pose into bones; `js/catbones.js` is its skeleton. `tools/cat.html` sculpts its body and saves `halls/cat.bin`: open it from a local server that can save files and run `make()` in the console after changing the shape or the skeleton. `js/windowseat.js` makes the two velvet window seats in the Entrance Hall, which the cat uses to reach the sills.

There is no build step: changes to these files go live once they are pushed. The one exception: after moving or recolouring anything in a hall, or moving the sun, run `tools/daylight.html` from a local server that can save files, or the daylight will no longer match. To change the valley or the clouds, run `tools/outside.html` the same way, and for the garden's leaves and flowers `tools/garden.html`. The valley is a lot for a laptop's graphics chip to set up: a browser started with `--use-angle=vulkan` paints it in a minute or two.

The statue of Jesus is adapted from ["Jesus statues"](https://sketchfab.com/3d-models/jesus-statues-a0e557068ce744d3a65c902acd8b29c2) by [thunk3d.scanner](https://sketchfab.com/thunk3d.scanner), licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). It was simplified, resized and given a white marble surface.

All works © Kyle Fitzgerald.
