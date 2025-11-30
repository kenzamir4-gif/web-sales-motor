import os
from flask import Flask, render_template, jsonify, request
import google.generativeai as genai
from duckduckgo_search import DDGS
from motor_data import get_all_motors, get_motor_by_id
import traceback
import random

app = Flask(__name__)

# =======================================================
# KONFIGURASI API KEY (AUTO DETECT)
# =======================================================
# Render akan pakai os.environ, Laptop lo akan pakai string cadangan
GEMINI_API_KEY = os.environ.get("GEMINI_API_KEY", "AIzaSyBZYbO58yIKtGCvramqwwhcHSWkyRR7n_Y")

try:
    genai.configure(api_key=GEMINI_API_KEY)
    model = genai.GenerativeModel('gemini-2.0-flash')
except Exception as e:
    print(f"Error Config: {e}")

# --- FUNGSI FORMAT DATA BROSUR ---
def generate_knowledge_base():
    all_data = get_all_motors()
    kb_text = "=== DATA RESMI BROSUR CIMB NIAGA FINANCE (OKTOBER 2025) ===\n"
    kb_text += "Program: Regular (DP/Admin Murah)\n"
    kb_text += "Periode: 20-31 Oktober 2025\n"
    kb_text += "Total Bayar Pertama (Admin): Rp 300.000 (Flat Semua Motor)\n\n"
    kb_text += "DAFTAR HARGA & CICILAN:\n"
    
    for m in all_data:
        cicilan_list = [f"{c['bulan']}x: {c['bayar']}" for c in m['cicilan']]
        cicilan_str = " | ".join(cicilan_list)
        kb_text += f"- {m['brand']} {m['nama']} | OTR: {m['harga']} | Cicilan: [{cicilan_str}]\n"
    
    return kb_text

BROCHURE_CONTEXT = generate_knowledge_base()

# --- FUNGSI GAMBAR HYBRID ---
def get_motor_image_url(keyword):
    print(f"🔍 Mencari gambar: {keyword}")
    try:
        with DDGS() as ddgs:
            query = f"motor {keyword} indonesia official studio photo white background"
            results = list(ddgs.images(query, max_results=1))
            if results:
                return results[0]['image']
    except:
        pass
    
    seed = random.randint(1, 9999)
    return f"https://image.pollinations.ai/prompt/motorcycle%20{keyword}%20indonesia%20showroom%20studio%20lighting%20realistic%20photo%204k?n={seed}"

# --- ROUTES ---
@app.route('/')
def index():
    return render_template('index.html')

@app.route('/chat')
def chat_page():
    return render_template('chat.html')

@app.route('/api/motors')
def api_motors():
    return jsonify(get_all_motors())

@app.route('/api/motor/<int:motor_id>')
def api_motor_detail(motor_id):
    motor = get_motor_by_id(motor_id)
    if motor:
        return jsonify(motor)
    return jsonify({"error": "Motor not found"}), 404

@app.route('/api/chat_ai', methods=['POST'])
def api_chat_ai():
    try:
        data = request.json
        user_message = data.get('message', '').lower()
        motor_id = data.get('motor_id')
        
        current_motor = get_motor_by_id(motor_id)
        target_motor_name = current_motor['nama'] if current_motor else "Motor Honda"
        
        keywords_db = get_all_motors()
        keywords_umum = ["nmax", "aerox", "pcx", "adv", "vario", "beat", "scoopy", "genio", "stylo", "fazzio", "filano", "gear", "freego", "lexi", "xmax", "r15", "r25", "mt15", "mt25", "vixion", "wr155", "klx", "ninja", "w175", "zx25r", "vespa", "sprint", "primavera", "gts"]

        detected_new = False
        for m in keywords_db:
            nama_simple = m['nama'].lower()
            nama_panggilan = m['nama'].split()[1].lower() if len(m['nama'].split()) > 1 else ""
            if nama_simple in user_message or (len(user_message) < 30 and nama_panggilan in user_message):
                target_motor_name = m['nama']
                detected_new = True
                break
        
        if not detected_new:
            for kw in keywords_umum:
                if kw in user_message:
                    target_motor_name = f"Motor {kw}"
                    detected_new = True
                    break

        final_image_url = get_motor_image_url(target_motor_name)

        system_instruction = f"""
        PERAN: Sales Assistant Resmi CIMB Niaga Finance.
        SUMBER DATA (HAFALKAN):
        {BROCHURE_CONTEXT}
        
        TUGAS UTAMA:
        1. Jawab pertanyaan user berdasarkan DATA BROSUR di atas.
        2. Jika user tanya cicilan, jawab lengkap (12x sampai 60x).
        3. Jika user tanya promo: "Program Regular CIMB Niaga, Admin 300rb, Tenor 5 tahun!".
        4. Motor yang dibahas: {target_motor_name}.
        5. WAJIB TAMPILKAN GAMBAR di akhir jawaban.
        
        FORMAT GAMBAR: <img src="{final_image_url}" class="chat-img" alt="{target_motor_name}">
        """

        response = model.generate_content(f"{system_instruction}\n\nUser: {user_message}")
        return jsonify({"reply": response.text})

    except Exception as e:
        print(f"🔥 ERROR: {e}")
        return jsonify({"reply": "Maaf kak, sistem sedang sibuk."})

if __name__ == '__main__':
    app.run(debug=True)