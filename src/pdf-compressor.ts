// pdf-compressor.ts
import { PDFDocument } from 'pdf-lib';

// Объявляем типы для pdfjs
declare global {
  interface Window {
    pdfjsLib: any;
  }
}

export class PDFCompressor {
  private maxImageWidth = 1600;
  private maxImageHeight = 1600;
  private imageQuality = 0.65;
  private dpi = 120;

  async compress(
    pdfBytes: ArrayBuffer,
    onProgress?: (progress: number, message: string) => void
  ): Promise<Uint8Array> {
    // Проверяем, что pdfjs загружен
    if (typeof window === 'undefined') {
      throw new Error('PDFCompressor работает только в браузере');
    }

    if (!window.pdfjsLib) {
      await this.loadPDFJSFromCDN();
    }
    
    onProgress?.(10, 'Загрузка PDF...');
    
    try {
      const pdfjsLib = window.pdfjsLib;
      
      // Загружаем PDF
      const loadingTask = pdfjsLib.getDocument({ data: pdfBytes });
      const pdf = await loadingTask.promise;
      const numPages = pdf.numPages;

      onProgress?.(20, `Обработка ${numPages} страниц...`);

      // Создаем новый PDF документ
      const newPdfDoc = await PDFDocument.create();

      // Обрабатываем каждую страницу
      for (let pageNum = 1; pageNum <= numPages; pageNum++) {
        const progress = 20 + (pageNum / numPages) * 60;
        onProgress?.(
          Math.min(progress, 80),
          `Обработка страницы ${pageNum} из ${numPages}...`
        );

        const page = await pdf.getPage(pageNum);
        const viewport = page.getViewport({ scale: 1.0 });

        // Рассчитываем масштаб
        const scale = Math.min(
          this.maxImageWidth / viewport.width,
          this.maxImageHeight / viewport.height,
          this.dpi / 72
        );

        const scaledViewport = page.getViewport({ scale });

        // Создаем canvas для рендеринга
        const canvas = document.createElement('canvas');
        const context = canvas.getContext('2d');
        
        if (!context) {
          throw new Error('Не удалось получить контекст canvas');
        }

        canvas.width = Math.ceil(scaledViewport.width);
        canvas.height = Math.ceil(scaledViewport.height);

        // Рендерим страницу
        await page.render({
          canvasContext: context,
          viewport: scaledViewport,
        }).promise;

        // Сжимаем canvas
        const imageData = await this.compressCanvas(canvas);
        
        // Добавляем изображение в новый PDF
        const image = await newPdfDoc.embedJpg(imageData);
        
        const newPage = newPdfDoc.addPage([canvas.width, canvas.height]);
        newPage.drawImage(image, {
          x: 0,
          y: 0,
          width: canvas.width,
          height: canvas.height,
        });
      }

      onProgress?.(90, 'Финальная обработка...');

      // Сохраняем PDF
      const compressedPdfBytes = await newPdfDoc.save();
      
      onProgress?.(100, 'Сжатие завершено!');
      
      return new Uint8Array(compressedPdfBytes);
    } catch (error) {
      console.error('Ошибка при сжатии PDF:', error);
      throw error;
    }
  }

  private async loadPDFJSFromCDN(): Promise<void> {
    return new Promise((resolve, reject) => {
      // Загружаем pdfjs из CDN
      const script = document.createElement('script');
      script.src = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
      script.onload = () => {
        // Инициализируем worker
        if (window.pdfjsLib && window.pdfjsLib.GlobalWorkerOptions) {
          window.pdfjsLib.GlobalWorkerOptions.workerSrc = 
            'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
        }
        resolve();
      };
      script.onerror = reject;
      document.head.appendChild(script);
    });
  }

  private async compressCanvas(canvas: HTMLCanvasElement): Promise<Uint8Array> {
    return new Promise((resolve, reject) => {
      canvas.toBlob(
        (blob) => {
          if (!blob) {
            reject(new Error('Не удалось создать изображение'));
            return;
          }
          
          const reader = new FileReader();
          reader.onloadend = () => {
            if (reader.result) {
              resolve(new Uint8Array(reader.result as ArrayBuffer));
            } else {
              reject(new Error('Не удалось прочитать blob'));
            }
          };
          reader.onerror = reject;
          reader.readAsArrayBuffer(blob);
        },
        'image/jpeg',
        this.imageQuality
      );
    });
  }

  setCompressionOptions(options: {
    maxWidth?: number;
    maxHeight?: number;
    quality?: number;
    dpi?: number;
  }) {
    if (options.maxWidth) this.maxImageWidth = options.maxWidth;
    if (options.maxHeight) this.maxImageHeight = options.maxHeight;
    if (options.quality !== undefined) this.imageQuality = options.quality;
    if (options.dpi) this.dpi = options.dpi;
  }
}