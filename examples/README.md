# Run the distance calculator

From the repository root, serve the checkout over HTTP so the browser can load the ES modules.

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Open [the calculator](http://127.0.0.1:8000/examples/). It imports the local library directly and calculates distances in your browser.

- Geographic compares New York City (40.7128°, −74.006°) and London (51.5074°, −0.1278°). The WGS84 surface distance is 5,585.23 km. The straight chord is 5,409.08 km.
- Cartesian uses coordinates in meters. From (0, 0) to (3, 4), the distance is 5 m.

Edit either point or change the output units to update the results and JavaScript. Select **Reset example** to restore the sample values.

## Check short distances

In **Geographic**, keep kilometers selected and leave Point A unchanged. Set Point B to latitude 40.7129345 and longitude −74.006. The surface result should read **0.014936 km**. Switch to meters and check for **14.94 m**. Changing units only affects the displayed precision and scale.
