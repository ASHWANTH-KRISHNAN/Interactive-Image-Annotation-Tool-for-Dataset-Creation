import os
import json
from flask import Flask, render_template, request, jsonify, send_from_directory, send_file
from werkzeug.utils import secure_filename
import shutil

app = Flask(__name__)

# Configuration
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
STATIC_IMG_DIR = os.path.join(BASE_DIR, 'static', 'images')
DATASET_DIR = os.path.join(BASE_DIR, 'dataset')
DATASET_IMG_DIR = os.path.join(DATASET_DIR, 'images')
DATASET_YOLO_DIR = os.path.join(DATASET_DIR, 'labels_yolo')
DATASET_JSON_DIR = os.path.join(DATASET_DIR, 'annotations_json')

os.makedirs(STATIC_IMG_DIR, exist_ok=True)
os.makedirs(DATASET_IMG_DIR, exist_ok=True)
os.makedirs(DATASET_YOLO_DIR, exist_ok=True)
os.makedirs(DATASET_JSON_DIR, exist_ok=True)

app.config['UPLOAD_FOLDER'] = STATIC_IMG_DIR
app.config['MAX_CONTENT_LENGTH'] = 16 * 1024 * 1024  # 16 MB max

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/upload', methods=['POST'])
def upload_file():
    if 'file' not in request.files:
        return jsonify({'error': 'No file part'}), 400
    file = request.files['file']
    if file.filename == '':
        return jsonify({'error': 'No selected file'}), 400
    if file:
        filename = secure_filename(file.filename)
        static_path = os.path.join(app.config['UPLOAD_FOLDER'], filename)
        file.save(static_path)
        
        # Copy to dataset folder
        shutil.copy(static_path, os.path.join(DATASET_IMG_DIR, filename))
        
        return jsonify({'message': 'File uploaded successfully', 'filename': filename}), 200

@app.route('/images/<filename>')
def serve_image(filename):
    return send_from_directory(app.config['UPLOAD_FOLDER'], filename)

@app.route('/save_annotations', methods=['POST'])
def save_annotations():
    data = request.json
    filename = data.get('image')
    annotations = data.get('annotations')
    img_width = data.get('image_width')
    img_height = data.get('image_height')
    
    if not filename or annotations is None:
        return jsonify({'error': 'Invalid data'}), 400
        
    name_no_ext = os.path.splitext(filename)[0]
    
    # Save YOLO format
    yolo_lines = []
    classes = ["person", "car", "dog", "cat", "helmet"]
    for ann in annotations:
        label = ann['label']
        class_id = classes.index(label) if label in classes else len(classes)
        # Normalizing coordinates
        x_center = (ann['x'] + ann['width']/2) / img_width
        y_center = (ann['y'] + ann['height']/2) / img_height
        w_norm = ann['width'] / img_width
        h_norm = ann['height'] / img_height
        yolo_lines.append(f"{class_id} {x_center:.6f} {y_center:.6f} {w_norm:.6f} {h_norm:.6f}")
        
    yolo_path = os.path.join(DATASET_YOLO_DIR, f"{name_no_ext}.txt")
    with open(yolo_path, 'w') as f:
        f.write('\n'.join(yolo_lines))
        
    # Save JSON format
    json_path = os.path.join(DATASET_JSON_DIR, f"{name_no_ext}.json")
    with open(json_path, 'w') as f:
        json.dump(data, f, indent=4)
        
    return jsonify({'message': 'Annotations saved successfully'}), 200

@app.route('/annotations/<filename>', methods=['GET'])
def get_annotations(filename):
    name_no_ext = os.path.splitext(filename)[0]
    json_path = os.path.join(DATASET_JSON_DIR, f"{name_no_ext}.json")
    if os.path.exists(json_path):
        with open(json_path, 'r') as f:
            data = json.load(f)
        return jsonify(data), 200
    return jsonify({'image': filename, 'annotations': []}), 200

@app.route('/export/yolo/<filename>', methods=['GET'])
def export_yolo(filename):
    name_no_ext = os.path.splitext(filename)[0]
    yolo_path = os.path.join(DATASET_YOLO_DIR, f"{name_no_ext}.txt")
    if os.path.exists(yolo_path):
        return send_file(yolo_path, as_attachment=True)
    return jsonify({'error': 'File not found'}), 404

@app.route('/export/coco', methods=['GET'])
def export_coco():
    # Combine all individual json into a single COCO structured json
    coco_data = {
        "images": [],
        "annotations": [],
        "categories": [
            {"id": 0, "name": "person"},
            {"id": 1, "name": "car"},
            {"id": 2, "name": "dog"},
            {"id": 3, "name": "cat"},
            {"id": 4, "name": "helmet"}
        ]
    }
    
    ann_id = 1
    image_id = 1
    cats = {c['name']: c['id'] for c in coco_data['categories']}
    
    for json_file in os.listdir(DATASET_JSON_DIR):
        if json_file.endswith('.json'):
            with open(os.path.join(DATASET_JSON_DIR, json_file), 'r') as f:
                data = json.load(f)
                img_name = data.get('image')
                img_w = data.get('image_width', 1000)
                img_h = data.get('image_height', 1000)
                
                coco_data['images'].append({
                    "id": image_id,
                    "file_name": img_name,
                    "width": img_w,
                    "height": img_h
                })
                
                for ann in data.get('annotations', []):
                    cat_name = ann['label']
                    if cat_name not in cats:
                        cats[cat_name] = len(cats)
                        coco_data['categories'].append({"id": cats[cat_name], "name": cat_name})
                        
                    coco_data['annotations'].append({
                        "id": ann_id,
                        "image_id": image_id,
                        "category_id": cats[cat_name],
                        "bbox": [ann['x'], ann['y'], ann['width'], ann['height']],
                        "area": ann['width'] * ann['height'],
                        "iscrowd": 0
                    })
                    ann_id += 1
                image_id += 1
                
    export_path = os.path.join(DATASET_DIR, 'coco_annotations.json')
    with open(export_path, 'w') as f:
        json.dump(coco_data, f, indent=4)
        
    return send_file(export_path, as_attachment=True)

if __name__ == '__main__':
    app.run(debug=True, port=5000)
