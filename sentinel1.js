// ============================================================================ 
// S1 PIPELINE: 4 SEPARATE SEASONS OVER 3 YEARS (2018, 2021, 2024) 
// ============================================================================ 

var aoi = ee.Geometry.Polygon([ 
  [[-58.4175, -10.3203], [-57.7771, -10.3203], [-57.7771, -9.6897], [-58.4175, -9.6897], [-58.4175, -10.3203]] 
], null, false); 

var years = [2018, 2021, 2024]; 

// 1. Definition of seasonal periods 
var seasons = [ 
  {name: '1_Wet_Peak', start: 1, end: 3},      // Jan - Mar 
  {name: '2_Trans_W_D', start: 4, end: 6},      // Apr - Jun (Wet to Dry transition)
  {name: '3_Dry_Peak', start: 7, end: 9},      // Jul - Sep 
  {name: '4_Trans_D_W', start: 10, end: 12}    // Oct - Dec (Dry to Wet transition)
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
      .median(); // Speckle noise reduction using monthly median 
     
    monthlyMedians.push(monthlyMedian); 
  } 
   
  // Seasonal mean of the 3 monthly medians 
  var seasonalMean = ee.ImageCollection.fromImages(monthlyMedians).mean().clip(aoi); 
   
  // Calculate VV/VH Ratio 
  var ratio = seasonalMean.select('VV').divide(seasonalMean.select('VH')).rename('Ratio'); 
   
  return seasonalMean.select(['VV', 'VH']).addBands(ratio); 
}; 

// 3. Main Loop: Generate 4 seasons for each year 
years.forEach(function(year) { 
   
  seasons.forEach(function(s) { 
    var img = getSeasonalImage(year, s); 
     
    // Generate filename (e.g., S1_2018_1_Wet_Peak) 
    var fileName = 'S1_' + year + '_' + s.name; 
     
    // Export task to Google Drive 
    Export.image.toDrive({ 
      image: img, 
      description: fileName, 
      folder: 'GEE_S1_Seasons', // Creates a specific folder in your Drive 
      scale: 10, 
      region: aoi, 
      maxPixels: 1e10, 
      crs: 'EPSG:32622' 
    }); 
     
    print('Task created: ' + fileName); 
  }); 
}); 

// 4. Visualization (Example: 2024 Dry Season) 
var checkImg = getSeasonalImage(2024, seasons[2]); 
Map.centerObject(aoi, 11); 
Map.addLayer(checkImg, {bands: ['VV', 'VH', 'Ratio'], min: [-20, -25, 0], max: [0, -5, 2]}, '2024 Dry Season Preview');