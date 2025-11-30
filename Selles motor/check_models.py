import google.generativeai as genai

# GANTI DENGAN API KEY LO
GEMINI_API_KEY = "AIzaSyBZYbO58yIKtGCvramqwwhcHSWkyRR7n_Y"

genai.configure(api_key=GEMINI_API_KEY)

print("Mencari model yang tersedia...")
try:
    for m in genai.list_models():
        if 'generateContent' in m.supported_generation_methods:
            print(f"- {m.name}")
except Exception as e:
    print(f"Error: {e}")