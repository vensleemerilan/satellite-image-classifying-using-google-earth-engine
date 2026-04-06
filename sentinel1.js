// ============================================================================ 
// S1 CLASSIFICATION: SEASONAL COMPOSITES + RANDOM FOREST
// ============================================================================ 

var aoi = ee.Geometry.Polygon([ 
  [[-58.4175, -10.3203], [-57.7771, -10.3203], [-57.7771, -9.6897], [-58.4175, -9.6897], [-58.4175, -10.3203]] 
], null, false); 

// Training samples and classification settings
var samples = ee.FeatureCollection("path-to-roi-on-your-gee/roi1");
var classProperty = 'classe';
var palette = ['#024f22', '#d5ff2c', '#3e2409', '#20bcd7'];
var years = [2018, 2021, 2024]; 

// 1. Definition of seasonal periods 
var seasons = [ 
  {name: '1_Wet_Peak', start: 1, end: 3},      
  {name: '2_Trans_W_D', start: 4, end: 6},      
  {name: '3_Dry_Peak', start: 7, end: 9},      
  {name: '4_Trans_D_W', start: 10, end: 12}    
]; 

// 2. Function to create seasonal composites (Mean of Medians) 
var getSeasonalImage = function(year, season) { 
  var monthlyMedians = []; 
   
  for (var m = season.start; m <= season.end; m++) { 
    var startDate = ee.Date.fromYMD(year, m, 1); 
    var endDate = startDate.advance(1, 'month'); 
     
    var monthlyMedian = ee.ImageCollection('COPERNICUS/S1_GRD') 
      .filterBounds(aoi) 
      .filterDate(startDate, endDate) 
      .filter(ee.Filter.eq('instrumentMode', 'IW')) 
      .filter(ee.Filter.listContains('transmitterReceiverPolarisation', 'VV')) 
      .filter(ee.Filter.listContains('transmitterReceiverPolarisation', 'VH')) 
      .median(); 
     
    monthlyMedians.push(monthlyMedian); 
  } 
   
  var seasonalMean = ee.ImageCollection.fromImages(monthlyMedians).mean().clip(aoi); 
  var ratio = seasonalMean.select('VV').divide(seasonalMean.select('VH')).rename('Ratio'); 
   
  return seasonalMean.select(['VV', 'VH']).addBands(ratio); 
}; 

// 3. Main Loop: Generate, Classify, and Export
years.forEach(function(year) { 
   
  seasons.forEach(function(s) { 
    var stack = getSeasonalImage(year, s); 
    var fileName = 'S1_Classified_' + year + '_' + s.name; 

    // --- ADDED CLASSIFIER PART ---
    
    // Train the Random Forest using S1 Bands (VV, VH, Ratio)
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

    var classified = stack.classify(classifier);

    // --- PROGRESSIVE SIEVE FILTER (Smoothing) ---
    var smoothed = classified;
    var sieveSizes = [10, 20, 30, 40, 50]; 
    
    sieveSizes.forEach(function(size) {
      var mask = smoothed.connectedPixelCount(size, false).lt(size);
      smoothed = smoothed.where(mask, smoothed.focalMode(1, 'square', 'pixels'));
    });

    // Export the Classified (and smoothed) map to Drive
    Export.image.toDrive({ 
      image: smoothed, 
      description: fileName, 
      folder: 'GEE_S1_Classifications', 
      scale: 10, 
      region: aoi, 
      maxPixels: 1e10, 
      crs: 'EPSG:32622' 
    }); 
     
    print('Classification Task created: ' + fileName); 
  }); 
}); 

// 4. Visualization Example (2024 Dry Season)
var previewImg = getSeasonalImage(2024, seasons[2]);
// Use the same classifier logic for the map display
var previewTrain = previewImg.sampleRegions({collection: samples, properties: [classProperty], scale: 10});
var previewClass = previewImg.classify(ee.Classifier.smileRandomForest(100).train(previewTrain, classProperty));

Map.centerObject(aoi, 11); 
Map.addLayer(previewClass, {min: 1, max: 4, palette: palette}, '2024 Dry Season Classification');