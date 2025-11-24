# MCP Sandbox Environment - Docker Image
# Pre-loaded with LibreOffice, Python, and automation tools

FROM ubuntu:22.04

# Prevent interactive prompts during installation
ENV DEBIAN_FRONTEND=noninteractive
ENV TZ=UTC

# Set up display for GUI applications
ENV DISPLAY=:99
ENV PYTHONUNBUFFERED=1

# Enable universe repository for python3-tk
RUN apt-get update && apt-get install -y software-properties-common \
    && add-apt-repository universe \
    && apt-get update

# Install system dependencies
RUN apt-get install -y \
    # LibreOffice suite
    libreoffice \
    libreoffice-calc \
    # Virtual display and X11
    xvfb \
    x11vnc \
    x11-utils \
    xdotool \
    # Screenshot and image tools
    scrot \
    gnome-screenshot \
    imagemagick \
    # Python with tkinter
    python3 \
    python3-pip \
    python3-dev \
    python3-tk \
    # Fonts for proper rendering
    fonts-liberation \
    fonts-dejavu-core \
    # Utilities
    wget \
    curl \
    unzip \
    && rm -rf /var/lib/apt/lists/*

# Install Python packages
RUN pip3 install --no-cache-dir \
    odfpy==1.4.1 \
    pandas==2.1.4 \
    openpyxl==3.1.2 \
    pyautogui==0.9.54 \
    Pillow==10.1.0 \
    python-xlib==0.33 \
    pyscreeze==0.1.30 \
    numpy==1.26.2

# Create workspace directory
RUN mkdir -p /workspace /opt/sandbox

# Copy sandbox scripts
COPY scripts/ /opt/sandbox/
RUN chmod +x /opt/sandbox/*.sh /opt/sandbox/*.py

# Set working directory
WORKDIR /workspace

# Expose VNC port (optional, for debugging)
EXPOSE 5900

# Entry point script
ENTRYPOINT ["/opt/sandbox/entrypoint.sh"]

# Default command - keep container running
CMD ["sleep", "infinity"]

