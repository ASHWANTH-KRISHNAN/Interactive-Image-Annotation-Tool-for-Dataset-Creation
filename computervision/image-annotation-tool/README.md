# Interactive Image Annotation Tool for Dataset Creation

## 1. Abstract
The creation of large-scale annotated datasets is a critical bottleneck in computer vision. This project presents an Interactive Image Annotation Tool designed to streamline the bounding-box annotation process for object detection tasks. Built with a Flask backend and a modern vanilla JavaScript frontend utilizing the HTML5 Canvas API, the tool allows users to upload images, dynamically draw and adjust bounding boxes, and label objects from an interactive sidebar. It supports crucial dataset formats including YOLO and COCO JSON, facilitating seamless integration with deep learning pipelines. Furthermore, the application features an intuitive dark mode, undo/redo mechanisms, and comprehensive keyboard shortcuts, demonstrating a robust, production-ready solution for academic and practical dataset generation.

## 2. Introduction
Deep learning models heavily rely on high-quality annotated data. Manual annotation is labor-intensive and error-prone. This project addresses the need for a localized, lightweight, cross-platform image annotation web application. It simplifies the pipeline from raw image to model-ready labels.

## 3. Problem Statement
To design and implement a web-based bounding box annotation tool that can load images, allow interactive drawing of regions of interest (ROI), and export the annotations in standardized formats (YOLO, COCO) without requiring a heavy installation process.

## 4. Literature Review
Common tools like LabelImg provide similar functionality but often require Python environment configurations and lack a modern web aesthetic. Web-based annotation tools leverage cross-platform browsers. Existing solutions like CVAT are too heavy for simple academic projects. This tool bridges the gap by offering a minimal yet powerful Web UI tailored specifically for single-user dataset compilation.

## 5. System Architecture
- **Frontend (Client):** HTML5, CSS3, JavaScript. Canvas API handles image rendering and geometry processing (drawing rects).
- **Backend (Server):** Python with Flask handles image storage, parsing JSON from the client, normalizing coordinate data for YOLO generation, and aggregating COCO structure.
- **Storage:** File-system based (JSON documents and TXT files) mapped to a standardized `dataset` folder tree.

## 6. Methodology
- **Upload Module:** Form Data transmitted to Flask via Fetch API, saved to static directory and mirrored to datasets folder.
- **Canvas Interaction:** Mousedown, mousemove, mouseup events dynamically redraw the image and shapes calculating relative boundaries.
- **State Management:** Stacks for history maintain states for Undo and Redo functions.

## 7. Implementation Details
The backend `app.py` exposes REST APIs. The frontend uses a responsive CSS layout with modern typography (Inter font). The Canvas scales internally based on pixel arrays but maintains proportional dimensioning for normalized YOLO exports.

## 8. Results
The tool successfully loads high-resolution images, allows sub-pixel bounding box manipulation, correctly maps labels to integer class IDs, and outputs identically structured YOLO/txt and COCO/json formats usable directly in PyTorch/Tensorflow frameworks.

## 9. Future Enhancements
- Polygon drawing for segmentation tasks.
- Project-level configurations (managing multiple classes).
- Auto-annotation using a pre-trained base model.
- Pan and scroll functionality for extreme magnification.

## 10. Conclusion
This annotation tool delivers a streamlined, effective methodology for creating vision datasets. Its lightweight structure, combined with premium aesthetics and essential user flows (undos, deletion, exporting), ensures efficiency in ground-truth generation for computer vision models.

---

## Folder Structure

```
image-annotation-tool/
├── app.py
├── requirements.txt
├── README.md
├── static/
│   ├── styles.css
│   ├── script.js
│   └── images/
├── templates/
│   └── index.html
└── dataset/
    ├── images/
    ├── labels_yolo/
    └── annotations_json/
```

## Installation & Run Guides

### Prerequisites
- Python 3.8+ installed.

### Steps
1. Navigate to the project directory:
   `cd path/to/image-annotation-tool`
2. Create virtual environment (optional but recommended):
   `python -m venv venv`
   `source venv/bin/activate` or `venv\Scripts\activate` on Windows
3. Install requirements:
   `pip install -r requirements.txt`
4. Run the app:
   `python app.py`
5. Open browser at:
   `http://127.0.0.1:5000`
