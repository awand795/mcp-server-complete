# MySQL & JSON User Management MCP Server

Project ini adalah implementasi **Model Context Protocol (MCP)** yang memungkinkan Claude Desktop (atau MCP Client lainnya) untuk mengelola data pengguna melalui MySQL dan file JSON. Server ini mendukung fitur lengkap MCP: **Resources**, **Tools**, dan **Prompts**.

---

## ✨ Fitur Utama

### 1. Resources (Data Virtual)
* `users://all`: Mengambil daftar lengkap seluruh user dari database/file JSON.
* `users://{userId}/profile`: Mengambil detail profil spesifik berdasarkan ID user menggunakan Resource Templates.

### 2. Tools (Aksi Pintar)
* `create-user`: Menambahkan user baru ke database (Nama, Email, Alamat, Telepon).
* `create-random-user`: Menggunakan kapabilitas **LLM Sampling** untuk membuat data user acak secara otomatis dan menyimpannya.

### 3. Prompts (Template Instruksi)
* `generate-fake-user`: Template perintah untuk meminta AI membuat data user berdasarkan nama tertentu.

---

## 🛠 Prasyarat

* **Node.js** (v18 atau lebih baru)
* **Google Gemini API Key** (Untuk fitur sampling/AI di sisi client)
* **Claude Desktop App** (Untuk integrasi server)

---

## 📦 Instalasi

1.  **Clone Repositori & Instal Dependensi:**
    ```bash
    npm install
    ```

2.  **Persiapkan Data:**
    Pastikan file `src/data/users.json` sudah ada (minimal berisi array kosong `[]`).

3.  **Setup Environment:**
    Buat file `.env` di root folder dan masukkan API Key Gemini Anda:
    ```env
    GEMINI_API_KEY=your_api_key_here
    ```

4.  **Build Proyek:**
    ```bash
    npm run build
    ```

---

## ⚙️ Konfigurasi Claude Desktop

Untuk menghubungkan server ini ke Claude Desktop, tambahkan konfigurasi berikut ke file `claude_desktop_config.json`:

**Lokasi File:**
* **Windows:** `%APPDATA%\Claude\claude_desktop_config.json`
* **macOS:** `~/Library/Application Support/Claude/claude_desktop_config.json`

**Isi Konfigurasi:**
```json
{
  "mcpServers": {
    "my-mcp-server": {
      "command": "node",
      "args": ["C:/path/to/your/project/build/server.js"],
      "env": {
        "GEMINI_API_KEY": "your_api_key_here"
      }
    }
  }
}