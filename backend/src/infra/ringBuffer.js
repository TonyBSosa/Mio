class RingBuffer {
  constructor(capacity = 240) {
    this.capacity = Math.max(1, Math.floor(capacity));
    this.items = new Array(this.capacity);
    this.head = 0;
    this.length = 0;
  }

  push(item) {
    const idx = (this.head + this.length) % this.capacity;
    this.items[idx] = item;
    if (this.length < this.capacity) {
      this.length++;
    } else {
      this.head = (this.head + 1) % this.capacity;
    }
  }

  toArray() {
    const out = new Array(this.length);
    for (let i = 0; i < this.length; i++) {
      out[i] = this.items[(this.head + i) % this.capacity];
    }
    return out;
  }

  latest() {
    if (this.length === 0) return null;
    return this.items[(this.head + this.length - 1) % this.capacity];
  }

  clear() {
    this.items = new Array(this.capacity);
    this.head = 0;
    this.length = 0;
  }
}

module.exports = { RingBuffer };
