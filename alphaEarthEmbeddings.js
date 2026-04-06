// ============================================================================
// CLASSIFICATION USING GOOGLE EMBEDDINGS – FINAL VERSION
// Available Years: 2017-2024
// ============================================================================

// AOI in EPSG:4326 (WGS 84)
var aoi = ee.Geometry.Polygon([[
  [-58.42684326171876, -10.184891536846338],
  [-57.76766357421876, -10.184891536846338],
  [-57.76766357421876, -9.82515197348957],
  [-58.42684326171876, -9.82515197348957],
  [-58.42684326171876, -10.184891536846338]
]], null, false);

Map.centerObject(aoi, 11);
Map.addLayer(aoi, {color: 'red'}, 'Study Area (AOI)');

// Calculate AOI surface area
var area_km2 = aoi.area(1).divide(1e6);
print('AOI Area (km²):', area_km2);

// Training samples (already in EPSG:4326)
var samples = ee.FeatureCollection("projects/project-tele-mars/assets/roi1");
Map.addLayer(samples, {color: 'yellow'}, 'Training Samples');

var classProperty = 'classe';
var palette = ['#024f22', '#d5ff2c', '#3e2409', '#20bcd7'];

// Google Embeddings (available data from 2017 to 2024)
var embeddings = ee.ImageCollection('GOOGLE/SATELLITE_EMBEDDING/V1/ANNUAL');

// Embedding bands (selecting the first 32 bands for optimization)
var bands = ['A01', 'A02', 'A03', 'A04', 'A05', 'A06', 'A07', 'A08', 
             'A09', 'A10', 'A11', 'A12', 'A13', 'A14', 'A15', 'A16',
             'A17', 'A18', 'A19', 'A20', 'A21', 'A22', 'A23', 'A24',
             'A25', 'A26', 'A27', 'A28', 'A29', 'A30', 'A31', 'A32'];

// Classification function using embeddings
function classifyYear(year) {
  print('--- Processing Year: ' + year + ' ---');
  
  // Set date range
  var startDate = ee.Date.fromYMD(year, 1, 1);
  var endDate = startDate.advance(1, 'year');
  
  // Filter embeddings collection
  var filtered = embeddings
    .filter(ee.Filter.date(startDate, endDate))
    .filterBounds(aoi);
  
  // Check the number of images found
  var count = filtered.size();
  print('  Number of images found:', count);
  
  // Reduction and clipping (maintaining EPSG:4326)
  var image = filtered
    .select(bands)
    .median()  // Reduce to a single composite image
    .clip(aoi);
  
  // Sample training areas
  // Everything stays in EPSG:4326 (no re-projection required)
  var train = image.sampleRegions({
    collection: samples,
    properties: [classProperty],
    scale: 10,
    tileScale: 4,
    geometries: true
  });
  
  print('  Number of training samples:', train.size());
  
  // Random Forest classifier training
  var rf = ee.Classifier.smileRandomForest({
    numberOfTrees: 100,
    variablesPerSplit: null,
    minLeafPopulation: 1,
    bagFraction: 0.5,
    seed: 0
  }).train({
    features: train,
    classProperty: classProperty,
    inputProperties: bands
  });
  
  // Execute classification
  var classified = image.classify(rf);
  
  // Display result on map
  Map.addLayer(classified, 
               {min: 1, max: 4, palette: palette},
               'Classification ' + year,
               true);
  
  print('  Classification completed for ' + year);
  
  return classified;
}

// AVAILABLE YEARS: 2017-2024
// Selecting representative years for the time series
var years = [2018, 2021, 2024];

// Dictionary to store classification results
var classifications = {};

// Loop through each year
years.forEach(function(year) {
  classifications['y' + year] = classifyYear(year);
});

// Export results to Google Drive (all in EPSG:4326)
Export.image.toDrive({
  image: classifications.y2018,
  description: 'Embeddings_Classification_2018',
  folder: 'GEE_Embeddings_Classification',
  fileNamePrefix: 'Class_Embeddings_2018',
  region: aoi,
  scale: 10,
  crs: 'EPSG:4326',  // Consistent with AOI and samples
  maxPixels: 1e10
});

Export.image.toDrive({
  image: classifications.y2021,
  description: 'Embeddings_Classification_2021',
  folder: 'GEE_Embeddings_Classification',
  fileNamePrefix: 'Class_Embeddings_2021',
  region: aoi,
  scale: 10,
  crs: 'EPSG:4326',
  maxPixels: 1e10
});

Export.image.toDrive({
  image: classifications.y2024,
  description: 'Embeddings_Classification_2024',
  folder: 'GEE_Embeddings_Classification',
  fileNamePrefix: 'Class_Embeddings_2024',
  region: aoi,
  scale: 10,
  crs: 'EPSG:4326',
  maxPixels: 1e10
});

print(' Embedding-based classification finished');