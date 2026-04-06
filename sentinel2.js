// ============================================================================
// 1. CONFIGURATION
// ============================================================================
var aoi = ee.Geometry.Polygon([
  [[-58.4175, -10.3203], [-57.7771, -10.3203], [-57.7771, -9.6897], [-58.4175, -9.6897], [-58.4175, -10.3203]]
], null, false);

// Training samples and classification settings
var samples = ee.FeatureCollection("projects/project-tele-mars/assets/roi1");
var classProperty = 'classe';
var palette = ['#024f22', '#d5ff2c', '#3e2409', '#20bcd7'];
var s2Bands = ['B2', 'B3', 'B4', 'B8', 'B11', 'B12'];

Map.centerObject(aoi, 11);

// ============================================================================
// 2. PRE-PROCESSING FUNCTION (Maximum Quality)
// ============================================================================
function maskS2clouds(image) {
  var qa = image.select('QA60');
  // Bits 10 and 11 are clouds and cirrus, respectively
  var cloudBitMask = 1 << 10;
  var cirrusBitMask = 1 << 11;
  
  // Both flags should be set to zero, indicating clear conditions
  var mask = qa.bitwiseAnd(cloudBitMask).eq(0)
    .and(qa.bitwiseAnd(cirrusBitMask).eq(0));
    
  return image.updateMask(mask).divide(10000)
    .select(s2Bands)
    .copyProperties(image, ["system:time_start"]);
}

// ============================================================================
// 3. CLASSIFICATION FUNCTION WITH PROGRESSIVE SIEVE FILTER
// ============================================================================
function classifyYear(year) {
  print('### ANALYZING YEAR ' + year + ' ###');
  
  // Counting strategy (Client-side to avoid memory errors)
  var months = [6, 7, 8, 9]; // Focus on dry season months
  var monthlyImagesList = [];

  for (var i = 0; i < months.length; i++) {
    var m = months[i];
    var start = ee.Date.fromYMD(year, m, 1);
    var end = start.advance(1, 'month');
    
    var monthCol = ee.ImageCollection('COPERNICUS/S2_SR_HARMONIZED')
      .filterBounds(aoi)
      .filterDate(start, end)
      .filter(ee.Filter.lt('CLOUDY_PIXEL_PERCENTAGE', 20));
    
    // Print image count to console
    print('Month ' + m + ' : ' + monthCol.size().getInfo() + ' images found');
    
    // Apply cloud mask and compute median to reduce artifacts
    monthlyImagesList.push(monthCol.map(maskS2clouds).median());
  }

  // Create composite stack (Mean of monthly medians)
  var baseImage = ee.ImageCollection.fromImages(monthlyImagesList).mean().clip(aoi);
  
  // Spectral Indices at 10m resolution
  var ndvi = baseImage.normalizedDifference(['B8', 'B4']).rename('NDVI');
  var mndwi = baseImage.normalizedDifference(['B3', 'B11']).rename('MNDWI');
  var stack = baseImage.addBands([ndvi, mndwi]);
  
  // Random Forest Training
  var training = stack.sampleRegions({
    collection: samples,
    properties: [classProperty],
    scale: 10,
    tileScale: 16
  });

  var classifier = ee.Classifier.smileRandomForest(100).train({
    features: training,
    classProperty: classProperty,
    inputProperties: stack.bandNames()
  });

  // Apply classification
  var classified = stack.classify(classifier);

  // --- 4. PROGRESSIVE SIEVE FILTER (SMOOTHING) ---
  // Removes isolated pixels ("salt and pepper" noise)
  var smoothed = classified;
  var sieveSizes = [10, 20, 30, 40, 50]; // Size in pixels
  
  sieveSizes.forEach(function(size) {
    var pixelCount = smoothed.connectedPixelCount(size, false);
    var mask = pixelCount.lt(size);
    // Replace small clusters with the most frequent value in the neighborhood
    smoothed = smoothed.where(mask, smoothed.focalMode(1, 'square', 'pixels'));
  });

  Map.addLayer(smoothed, {min: 1, max: 4, palette: palette}, 'Classification ' + year + ' (Sieved)');
  
  return smoothed;
}

// ============================================================================
// 5. EXECUTION FOR SELECTED YEARS
// ============================================================================
var years = [2018, 2021, 2024];

years.forEach(function(year) {
  var result = classifyYear(year);
  
  // Export at native 10m resolution to Google Drive
  Export.image.toDrive({
    image: result,
    description: 'Amazon_Classification_10m_' + year,
    folder: 'Remote_Sensing_Project',
    scale: 10,
    region: aoi,
    maxPixels: 1e10
  });
});