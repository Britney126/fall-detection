import express, { Request, Response } from 'express';
import { createServer as createViteServer } from 'vite';
import multer from 'multer';
import fs from 'fs';
import path from 'path';  
import sharp from 'sharp';
import dotenv from 'dotenv';

// 加载环境变量
dotenv.config();

// 事故处理流程: 裁剪并保存
async function shot_accident(imageBuffer: Buffer, bboxes: any[]) {
  const savePath = path.join(process.cwd(), 'dist', 'save_accident');
  if (!fs.existsSync(savePath)) {
    fs.mkdirSync(savePath, { recursive: true });
  }

  const savedPaths: string[] = [];
  for (let i = 0; i < bboxes.length; i++) {
    const box = bboxes[i];
    if (box.label === 'accident') {
      const _id = Math.random().toString(36).substring(7); // 模拟流水号 ID
      const fileName = `${_id}.jpg`;
      const filePath = path.join(savePath, fileName);
      
      try {
         // 保存事故图片
         const width = Math.max(1, Math.floor(box.x2 - box.x1));
         const height = Math.max(1, Math.floor(box.y2 - box.y1));
         
         await sharp(imageBuffer)
           .extract({ 
             left: Math.floor(box.x1), 
             top: Math.floor(box.y1), 
             width, 
             height 
           })
           .toFile(filePath);
           
         console.log(`[Server] 已保存事故图片截图至: ${filePath}`);
         savedPaths.push(`/save_accident/${fileName}`);
      } catch (err) {
        console.error("提取事故图片失败:", err);
      }
    }
  }
  return savedPaths;
}

// Express 后端入口
async function startServer() {
  const app = express();
  const PORT = 3000;
  
  // 仅在内存保存上传的文件
  const upload = multer({ storage: multer.memoryStorage() });

  app.use(express.json());

  // 检测接口 - 仅用于保存事故图片
  app.post("/api/detect", upload.single("file"), async (req: Request, res: Response): Promise<void> => {
    console.log(`[Express] Received POST /api/detect request. Body:`, req.body, `File:`, req.file ? `Yes (${req.file.size} bytes)` : 'No');
    try {
      if (!req.file) {
        res.status(400).json({ error: "未上传文件" });
        return;
      }
      
      const imageBuffer = req.file.buffer;
      
      let savedImages: string[] = [];
      
      // 如果前端已评估为事故，保存图片
      if (req.body.isAccident) {
        const isAccident = req.body.isAccident === 'true';
        if (isAccident) {
           savedImages = await shot_accident(imageBuffer, [{ label: 'accident', x1: 0, y1: 0, x2: 640, y2: 480 }]);
        }
      }

      res.json({
        success: true,
        data: {
          bboxes: [],        // 正常目标 (已移至Python后端处理)
          bboxes_sg: [],     // 事故信息 (已移至Python后端处理)
          savedImages        // 截图存档路径列表
        }
      });
      
    } catch (error: any) {
      console.error(error);
      res.status(500).json({ error: error.message });
    }
  });

  // Vite 中间件（在非生产环境下启用）
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  // 静态文件服务 - 事故图片
  app.use('/save_accident', express.static(path.join(process.cwd(), 'dist', 'save_accident')));

  // Global Error Handler to return JSON instead of HTML
  app.use((err: any, req: Request, res: Response, next: any) => {
    console.error('[Express Error]', err);
    res.status(500).json({ success: false, error: err.message || "Internal Server Error" });
  });

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Frontend Server running on port ${PORT}`);
  });
}

startServer();
