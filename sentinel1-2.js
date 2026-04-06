// ============================================================================
// 1. CONFIGURATION
// ============================================================================
var aoi = ee.Geometry.Polygon([
  [[-58.4175, -10.3203], [-57.7771, -10.3203], [-57.7771, -9.6897], [-58.4175, -9.6897], [-58.4175, -10.3203]]
], null, false);

// Training data and styling
var samples = ee.FeatureCollection("path-to-roi-on-your-gee/roi1");
var classProperty = 'classe';
var palette = ['#024f22', '#d5ff2c', '#3e2409', '#20bcd7'];

Map.centerObject(aoi, 11);

// ============================================================================
// 2. STRATEGIC FUSION FUNCTION (S2: 4 months | S1: 12 months)
// ============================================================================
function classifyFusion(year) {
  print('### STARTING FUSION FOR YEAR ' + year + ' ###');
  
  // --- SENTINEL-2 DATA (Dry Season: 4 months) ---
  // Focusing on the dry season ensures minimal cloud interference for optical bands
  var monthsS2 = [6, 7, 8, 9];
  var s2List = [];
  
  for (var i = 0; i < monthsS2.length; i++) {
    var m2 = monthsS2[i];
    var s2Col = ee.ImageCollection('COPERNICUS/S2_SR_HARMONIZED')
      .filterBounds(aoi)
      .filterDate(ee.Date.fromYMD(year, m2, 1), ee.Date.fromYMD(year, m2, 1).advance(1, 'month'))
      .filter(ee.Filter.lt('CLOUDY_PIXEL_PERCENTAGE', 20));
    
    var s2Med = s2Col.map(function(img) {
      var qa = img.select('QA60');
      var mask = qa.bitwiseAnd(1 << 10).eq(0).and(qa.bitwiseAnd(1 << 11).eq(0));
      return img.updateMask(mask).divide(10000).select(['B2','B3','B4','B8','B11','B12']);
    }).median();
    s2List.push(s2Med);
  }
  var s2Base = ee.ImageCollection.fromImages(s2List).mean();
  print('S2 (Optical): 4-month composite generated for ' + year);

  // --- SENTINEL-1 DATA (Full Year: 12 months) ---
  // Using a full year of Radar data provides a stable