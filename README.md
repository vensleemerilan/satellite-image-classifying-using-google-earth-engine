# Multi-Temporal Land Cover Classification in the Amazon

**Authors:** Venslee MERILAN, Nada ED-DARIY  
**Platform:** Google Earth Engine (GEE)  
**Study Period:** 2018, 2021, 2024  
**Region:** Amazon Basin (Mato Grosso / Rondônia area)

-----

## 📁 Project Structure

```text
.
├── .gitignore                # Prevents system junk and heavy spatial data upload
├── README.md                 # Project documentation and methodology
├── scripts/                  # Google Earth Engine JavaScript scripts
│   ├── sentinel1.js          # Seasonal Radar (SAR) processing & classification
│   ├── sentinel2.js          # Multispectral optical classification
│   ├── sentinel1-2.js        # Multi-sensor Fusion (SAR + Optical)
│   └── alphaEarthEmbeddings.js # Deep Learning feature classification (Google Embeddings)
└── assets/                   # GIS vector data (Training & Study Area)
    ├── roi1.* # Training Samples (Digitized from 2018 imagery)
    ├── roi2.* # Training Samples (Stable/invariant areas)
    └── region.* # Shapefile defining the Study Area (AOI)
```

-----

## 📌 Project Overview

This project implements a robust pipeline for monitoring forest degradation and land cover changes in the Amazon. It compares two distinct methodologies:

1.  **Radar-Optical Fusion:** Processing Sentinel-1 (SAR) and Sentinel-2 (Multispectral) data.
2.  **Deep Learning Embeddings:** Leveraging the `GOOGLE/SATELLITE_EMBEDDING` dataset for high-level feature extraction.

The goal is to provide a highly accurate, 10m-resolution classification map to track environmental changes over a 6-year period.

-----

## 🛠️ Methodology & Scripts

### 1\. Sentinel-1 Radar Processing (`sentinel1.js`)

To overcome constant cloud cover, this script processes **Sentinel-1 GRD** data.

  * **Seasonal Composites:** Creates 4 seasonal phases per year.
  * **Speckle Reduction:** Uses monthly median reductions to minimize radar noise.
  * **Feature Engineering:** Calculates the **VV/VH Ratio**, highly sensitive to forest structure.

### 2\. Multispectral Classification (`sentinel2.js`)

A machine learning approach using **Sentinel-2 Surface Reflectance**.

  * **Cloud Masking:** Advanced bitmasking via the `QA60` band.
  * **Indices:** Integration of **NDVI** (Vegetation) and **MNDWI** (Water) at 10m.
  * **Post-Processing:** Implementation of a **Progressive Sieve Filter** to remove "salt and pepper" noise.

### 3\. Advanced Fusion & Embeddings

  * **Fusion (`sentinel1-2.js`):** Combines SAR texture with optical spectral data for maximum accuracy.
  * **Embeddings (`alphaEarthEmbeddings.js`):** Uses 32-dimensional deep learning features to classify complex tropical landscapes.

-----

## 🧪 Experiment: Training Sensitivity & Temporal Stability

The repository includes two distinct training sets to evaluate classifier performance:

  * **ROI 1 (2018 Baseline):** Digitized using only 2018 imagery. This tests the **temporal transferability** of the model—how well signatures from 2018 apply to 2021 and 2024.
  * **ROI 2 (Multi-Temporal Invariants):** Selected from areas showing **no land-cover variation** between 2018 and 2024. This provides "clean" spectral signatures.

**How to switch:**
In any script, update the asset path:

```javascript
var samples = ee.FeatureCollection("projects/your-project/assets/roi1"); // Baseline
// var samples = ee.FeatureCollection("projects/your-project/assets/roi2"); // Stable
```

-----

## 📊 Classes & Visualization

  * 🟢 **Forest** (`#024f22`)
  * 🟡 **Agriculture/Pasture** (`#d5ff2c`)
  * 🟤 **Bare Soil/Degraded** (`#3e2409`)
  * 🔵 **Water** (`#20bcd7`)

-----

## 📈 Technical Specifications

  * **Spatial Resolution:** 10 meters.
  * **Coordinate System:** EPSG:4326 (WGS 84).
  * **Classifier:** Random Forest (100 trees).
  * **Data Sources:** Copernicus Sentinel-1/2, Google Satellite V1 Annual Embeddings.

-----
