import { localRoom } from "./localRoom";
import { defineConfig } from "vite";
import tailwind from "@tailwindcss/vite";
export default defineConfig({ plugins: [tailwind(), localRoom()] });
