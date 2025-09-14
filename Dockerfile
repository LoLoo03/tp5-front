# Etapa 1: Construcción (Build)
# Usamos una imagen de Node para compilar el proyecto de React.
FROM node:18-alpine AS build

# Establecemos el directorio de trabajo.
WORKDIR /app

# Copiamos los archivos de dependencias e instalamos.
COPY package*.json ./
RUN npm install

# Copiamos el resto de los archivos del proyecto.
COPY . .

# Creamos la versión de producción de la aplicación.
# El resultado quedará en la carpeta /app/dist
RUN npm run build

# Etapa 2: Servidor (Serve)
# Usamos una imagen ligera de Nginx para servir los archivos estáticos.
FROM nginx:1.25-alpine

# Copiamos los archivos de producción generados en la etapa anterior
# al directorio raíz de Nginx.
COPY --from=build /app/dist /usr/share/nginx/html

# Opcional pero recomendado: Copiamos una configuración personalizada de Nginx
# para manejar correctamente las rutas de una Single Page Application (SPA).
COPY nginx/default.conf /etc/nginx/conf.d/default.conf

# Exponemos el puerto 80.
EXPOSE 80

# Comando para iniciar Nginx en primer plano.
CMD ["nginx", "-g", "daemon off;"]

