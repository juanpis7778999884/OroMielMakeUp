import os
import base64
import requests
import cv2
import numpy as np
import mediapipe as mp
from PIL import Image
from tqdm import tqdm
import torch

# Importamos SAM 2 localmente
from iopaint.plugins.segment_anything2.build_sam import build_sam2
from iopaint.plugins.segment_anything2.sam2_image_predictor import SAM2ImagePredictor

# ==========================================================
# CONFIGURACIÓN
# ==========================================================
CARPETA_ENTRADA = r"C:\Users\Usuario\Downloads\OroMiel_Skincare_imagenes"
CARPETA_SALIDA = r"C:\Users\Usuario\Downloads\OroMiel_Skincare_imagenes_limpias"
IOPAINT_URL = "http://127.0.0.1:8080/api/v1/inpaint"
RUTA_MODELO_SAM = r"C:\Users\Usuario\.cache\torch\hub\checkpoints\sam2_hiera_base_plus.pt"

# ==========================================================
# INICIALIZAR MODELOS
# ==========================================================
print("1. Cargando MediaPipe...")
mp_hands = mp.solutions.hands
hands_detector = mp_hands.Hands(
    static_image_mode=True, 
    max_num_hands=2, 
    min_detection_confidence=0.3
)

print("2. Cargando SAM 2 (esto puede tardar un poco)...")
sam2_model = build_sam2("sam2_base", ckpt_path=RUTA_MODELO_SAM, device="cpu")
predictor = SAM2ImagePredictor(sam2_model)

os.makedirs(CARPETA_SALIDA, exist_ok=True)

# ==========================================================
# FUNCIONES
# ==========================================================
def cargar_imagen(ruta):
    try:
        with Image.open(ruta) as img_pil:
            if img_pil.mode != 'RGB':
                img_pil = img_pil.convert('RGB')
            return cv2.cvtColor(np.array(img_pil), cv2.COLOR_RGB2BGR)
    except Exception:
        return None

def guardar_imagen(img_bgr, ruta_salida, extension):
    img_rgb = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2RGB)
    img_pil = Image.fromarray(img_rgb)
    if extension.lower() in [".jpg", ".jpeg"]:
        img_pil.save(ruta_salida, format="JPEG", quality=95)
    elif extension.lower() == ".webp":
        img_pil.save(ruta_salida, format="WEBP", quality=95, method=6)
    else:
        img_pil.save(ruta_salida)

def crear_mascara_sam(img_bgr):
    h, w = img_bgr.shape[:2]
    img_rgb = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2RGB)
    
    # 1. MediaPipe busca la mano
    resultados = hands_detector.process(img_rgb)
    if not resultados.multi_hand_landmarks:
        return None

    # 2. Le pasamos la imagen a SAM 2
    predictor.set_image(img_rgb)
    mascara_final = np.zeros((h, w), dtype=np.uint8)

    for mano in resultados.multi_hand_landmarks:
        # SOLO usamos 2 puntos: Muñeca (0) y base del dedo medio (9)
        # Esto evita que SAM 2 se confunda con el frasco
        x_wrist, y_wrist = int(mano.landmark[0].x * w), int(mano.landmark[0].y * h)
        x_mid, y_mid = int(mano.landmark[9].x * w), int(mano.landmark[9].y * h)

        puntos_np = np.array([[x_wrist, y_wrist], [x_mid, y_mid]])
        labels_np = np.array([1, 1]) # 1 = Positivo (es la mano)

        # 3. SAM 2 predice (pedimos múltiples máscaras y elegimos la mejor)
        masks, scores, _ = predictor.predict(
            point_coords=puntos_np,
            point_labels=labels_np,
            multimask_output=True,
        )
        
        # Tomamos la máscara con el puntaje más alto
        best_idx = np.argmax(scores)
        mask = masks[best_idx].astype(np.uint8) * 255
        
        mascara_final = cv2.bitwise_or(mascara_final, mask)

    # 4. Suavizar bordes
    kernel = np.ones((7, 7), np.uint8)
    mascara_final = cv2.dilate(mascara_final, kernel, iterations=1)
    mascara_final = cv2.GaussianBlur(mascara_final, (9, 9), 0)
    
    return mascara_final

def enviar_a_iopaint(img_bgr, mascara_np):
    _, buffer_img = cv2.imencode(".png", img_bgr)
    img_b64 = base64.b64encode(buffer_img).decode("utf-8")

    _, buffer_mask = cv2.imencode(".png", mascara_np)
    mask_b64 = base64.b64encode(buffer_mask).decode("utf-8")

    payload = {
        "image": f"data:image/png;base64,{img_b64}",
        "mask": f"data:image/png;base64,{mask_b64}",
        "model": "lama",
        "hdStrategy": "Crop"
    }

    respuesta = requests.post(IOPAINT_URL, json=payload, timeout=300)
    respuesta.raise_for_status()
    return respuesta.content

# ==========================================================
# PROCESAMIENTO
# ==========================================================
if __name__ == "__main__":
    extensiones = (".webp", ".jpg", ".jpeg", ".png")
    archivos = sorted([f for f in os.listdir(CARPETA_ENTRADA) if f.lower().endswith(extensiones)])
    
    # ⚠️ PRUEBA PILOTO: Descomenta esta línea para probar SOLO 1 FOTO primero
    archivos = archivos[:1] 
    
    if not archivos:
        print(f"No se encontraron imágenes en {CARPETA_ENTRADA}")
    else:
        print(f"Se encontraron {len(archivos)} imágenes. Iniciando proceso...")
        
        for archivo in tqdm(archivos, desc="Limpiando fotos"):
            ruta_in = os.path.join(CARPETA_ENTRADA, archivo)
            ruta_out = os.path.join(CARPETA_SALIDA, archivo)
            
            if os.path.exists(ruta_out):
                continue
                
            img_bgr = cargar_imagen(ruta_in)
            if img_bgr is None:
                continue

            try:
                mascara_mano = crear_mascara_sam(img_bgr)
                
                if mascara_mano is None or np.count_nonzero(mascara_mano) < 1000:
                    # Si SAM falla o la máscara es muy pequeña, guardar original
                    tqdm.write(f"  [!] SAM no detectó la mano en {archivo}, copiando original...")
                    extension = os.path.splitext(archivo)[1]
                    guardar_imagen(img_bgr, ruta_out, extension)
                    continue

                resultado_bytes = enviar_a_iopaint(img_bgr, mascara_mano)
                
                img_res = cv2.imdecode(np.frombuffer(resultado_bytes, np.uint8), cv2.IMREAD_COLOR)
                extension = os.path.splitext(archivo)[1]
                guardar_imagen(img_res, ruta_out, extension)

            except Exception as e:
                tqdm.write(f"\nError procesando {archivo}: {e}")
                extension = os.path.splitext(archivo)[1]
                guardar_imagen(img_bgr, ruta_out, extension)

    print("\n¡Proceso finalizado! Revisa la carpeta:", CARPETA_SALIDA)