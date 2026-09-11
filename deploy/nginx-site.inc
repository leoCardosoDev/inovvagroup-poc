# Include inside the existing HTTPS server for www.inovvacapitalgroup.com.br.
# Set that server's root to the generated dist/ directory.
# Keep certificate paths and TLS settings in the hosting configuration.
index index.html;
error_page 404 /404.html;
location = /404.html {
    internal;
    add_header X-Robots-Tag "noindex" always;
}
location = /index.html {
    return 301 https://www.inovvacapitalgroup.com.br/;
}
location / {
    try_files $uri $uri/ =404;
    add_header Cache-Control "public, max-age=0, must-revalidate";
}
location /assets/ {
    try_files $uri =404;
    expires 7d;
    add_header X-Content-Type-Options nosniff;
}
gzip on;
gzip_vary on;
gzip_min_length 1024;
gzip_types text/css application/javascript application/json application/ld+json application/xml text/xml image/svg+xml application/manifest+json;
add_header X-Content-Type-Options nosniff always;
add_header Referrer-Policy strict-origin-when-cross-origin always;
