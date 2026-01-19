import './style.css';
import { PDFCompressor } from './pdf-compressor';

const app = document.querySelector<HTMLDivElement>('#app')!;

app.innerHTML = `
  <div class="container">
    <div class="card">
      <h1>📄 PDF Компрессор</h1>
      <p class="subtitle">Сожмите ваш PDF файл с минимальной потерей качества</p>
      
      <div class="upload-area" id="uploadArea">
        <div class="upload-content">
          <svg class="upload-icon" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
          </svg>
          <p class="upload-text">Перетащите PDF файл сюда или нажмите для выбора</p>
          <p class="upload-hint">Поддерживаются только PDF файлы</p>
        </div>
        <input type="file" id="fileInput" accept=".pdf" style="display: none;" />
      </div>

      <div class="progress-container" id="progressContainer" style="display: none;">
        <div class="progress-bar">
          <div class="progress-fill" id="progressFill"></div>
        </div>
        <p class="progress-text" id="progressText">Обработка...</p>
      </div>

      <div class="result-container" id="resultContainer" style="display: none;">
        <div class="result-info">
          <div class="result-item">
            <span class="result-label">Исходный размер:</span>
            <span class="result-value" id="originalSize">-</span>
          </div>
          <div class="result-item">
            <span class="result-label">Новый размер:</span>
            <span class="result-value success" id="newSize">-</span>
          </div>
          <div class="result-item">
            <span class="result-label">Сжатие:</span>
            <span class="result-value success" id="compression">-</span>
          </div>
        </div>
        <button class="download-btn" id="downloadBtn">
          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
          </svg>
          Скачать сжатый PDF
        </button>
      </div>

      <div class="error-container" id="errorContainer" style="display: none;">
        <p class="error-text" id="errorText"></p>
      </div>
    </div>
  </div>
`;

const compressor = new PDFCompressor();

const uploadArea = document.getElementById('uploadArea')!;
const fileInput = document.getElementById('fileInput') as HTMLInputElement;
const progressContainer = document.getElementById('progressContainer')!;
const progressFill = document.getElementById('progressFill')!;
const progressText = document.getElementById('progressText')!;
const resultContainer = document.getElementById('resultContainer')!;
const downloadBtn = document.getElementById('downloadBtn')!;
const errorContainer = document.getElementById('errorContainer')!;
const errorText = document.getElementById('errorText')!;

let originalFile: File | null = null;
let compressedPdfBytes: Uint8Array | null = null;

// Обработка клика по области загрузки
uploadArea.addEventListener('click', () => {
  fileInput.click();
});

// Обработка выбора файла
fileInput.addEventListener('change', async (e) => {
  const file = (e.target as HTMLInputElement).files?.[0];
  if (file && file.type === 'application/pdf') {
    await processFile(file);
  } else {
    showError('Пожалуйста, выберите PDF файл');
  }
});

// Обработка перетаскивания файла
uploadArea.addEventListener('dragover', (e) => {
  e.preventDefault();
  uploadArea.classList.add('dragover');
});

uploadArea.addEventListener('dragleave', () => {
  uploadArea.classList.remove('dragover');
});

uploadArea.addEventListener('drop', async (e) => {
  e.preventDefault();
  uploadArea.classList.remove('dragover');
  
  const file = e.dataTransfer?.files[0];
  if (file && file.type === 'application/pdf') {
    await processFile(file);
  } else {
    showError('Пожалуйста, перетащите PDF файл');
  }
});

// Обработка скачивания
downloadBtn.addEventListener('click', () => {
  if (compressedPdfBytes && originalFile) {
    const blob = new Blob([compressedPdfBytes], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = originalFile.name.replace('.pdf', '_compressed.pdf');
    a.click();
    URL.revokeObjectURL(url);
  }
});

async function processFile(file: File) {
  originalFile = file;
  hideAll();
  progressContainer.style.display = 'block';
  
  try {
    const fileBytes = await file.arrayBuffer();
    const originalSize = file.size;
    
    updateProgress(10, 'Чтение PDF файла...');
    
    updateProgress(30, 'Извлечение изображений...');
    
    updateProgress(50, 'Сжатие изображений...');
    
    const compressedBytes = await compressor.compress(fileBytes, (progress, message) => {
      updateProgress(50 + progress * 0.4, message);
    });
    
    updateProgress(95, 'Создание нового PDF...');
    
    compressedPdfBytes = compressedBytes;
    
    updateProgress(100, 'Готово!');
    
    setTimeout(() => {
      showResult(originalSize, compressedBytes.byteLength);
    }, 500);
    
  } catch (error) {
    showError(`Ошибка при обработке файла: ${error instanceof Error ? error.message : 'Неизвестная ошибка'}`);
  }
}

function updateProgress(percent: number, message: string) {
  progressFill.style.width = `${percent}%`;
  progressText.textContent = message;
}

function showResult(originalSize: number, newSize: number) {
  hideAll();
  resultContainer.style.display = 'block';
  
  const originalSizeMB = (originalSize / 1024 / 1024).toFixed(2);
  const newSizeMB = (newSize / 1024 / 1024).toFixed(2);
  const compressionPercent = ((1 - newSize / originalSize) * 100).toFixed(1);
  
  document.getElementById('originalSize')!.textContent = `${originalSizeMB} MB`;
  document.getElementById('newSize')!.textContent = `${newSizeMB} MB`;
  document.getElementById('compression')!.textContent = `${compressionPercent}%`;
}

function showError(message: string) {
  hideAll();
  errorContainer.style.display = 'block';
  errorText.textContent = message;
  
  setTimeout(() => {
    errorContainer.style.display = 'none';
  }, 5000);
}

function hideAll() {
  progressContainer.style.display = 'none';
  resultContainer.style.display = 'none';
  errorContainer.style.display = 'none';
}

