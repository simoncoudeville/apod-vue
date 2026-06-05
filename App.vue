<template>
  <header class="header" :class="{ headerOverlay: view === 'detail' }">
    <template v-if="view === 'detail'">
      <button
        class="iconButton surface"
        @click="goToOverview"
        aria-label="Back to overview"
      >
        <PhArrowLeft />
      </button>
      <div class="controls surface">
        <button
          class="iconButton controls-prev"
          @click="previousDay"
          :disabled="loading"
          aria-label="Previous day"
        >
          <PhCaretLeft />
        </button>
        <button
          class="iconButton controls-next"
          @click="nextDay"
          :disabled="loading || isToday"
          aria-label="Next day"
        >
          <PhCaretRight />
        </button>
      </div>
    </template>
    <h1 v-else>Astronomy Picture of the Day</h1>
  </header>

  <main
    class="overview"
    v-if="view === 'overview' && overviewData.length && !overviewLoading"
  >
    <a
      v-for="item in overviewData"
      :key="item.date"
      class="overviewItem"
      :href="detailHref(item.date)"
      @click="onItemClick($event, item.date)"
    >
      <div class="overviewThumb">
        <img
          v-if="thumbFor(item)"
          :src="thumbFor(item)"
          :alt="item.title"
          loading="lazy"
        />
        <video
          v-else-if="videoFrameFor(item)"
          :src="videoFrameFor(item)"
          muted
          playsinline
          preload="metadata"
        ></video>
        <span v-else class="overviewPlaceholder">No preview</span>
        <span v-if="item.media_type !== 'image'" class="videoBadge surface">
          <PhPlay weight="fill" />
        </span>
      </div>
      <div class="overviewMeta">
        <p class="date">{{ formatDate(item.date) }}</p>
        <h2>{{ item.title }}</h2>
      </div>
    </a>
  </main>

  <div
    v-if="view === 'overview' && canLoadMore && !overviewLoading"
    class="loadMore"
  >
    <span
      v-if="loadingMore"
      class="loaderShapes"
      :style="{ '--cycle': shapes.length * shapeStep + 's' }"
      aria-label="Loading"
      role="status"
    >
      <svg
        v-for="(shape, i) in shapes"
        :key="i"
        class="loaderShape"
        :style="{ animationDelay: i * shapeStep + 's' }"
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 200 200"
      >
        <g :transform="shape.transform">
          <path
            :d="shape.d"
            :fill-rule="shape.fillRule"
            :clip-rule="shape.fillRule"
          />
        </g>
      </svg>
    </span>
    <button
      v-else
      class="iconButton surface"
      @click="loadMore"
      aria-label="Load more"
    >
      <PhPlus />
    </button>
  </div>

  <main class="content" v-if="view === 'detail' && apodData && !loading">
    <div class="imageContainer" ref="imageContainer">
      <div class="mediaSwap">
        <transition name="fade" appear>
          <div
            v-if="apodData.media_type === 'image'"
            :key="'image:' + apodData.url"
          >
            <img
              :src="apodData.url"
              :alt="apodData.title"
              class="apodImage"
              :class="{ apodImagePinned: imagePinned }"
            />
          </div>
          <div
            v-else-if="isVideoFile(apodData.url)"
            class="videoContainer"
            :key="'videofile:' + apodData.url"
          >
            <video
              :src="apodData.url"
              :title="apodData.title"
              class="apodVideo"
              :class="{ apodImagePinned: imagePinned }"
              controls
              playsinline
              preload="metadata"
            ></video>
          </div>
          <div
            v-else-if="apodData.media_type === 'video'"
            class="videoContainer"
            :key="'video:' + apodData.url"
          >
            <iframe
              :src="apodData.url"
              :title="apodData.title"
              frameborder="0"
              allowfullscreen
            >
            </iframe>
          </div>
          <div
            v-else-if="apodData.media_type === 'other'"
            class="videoContainer"
            :key="'other:' + apodData.url"
          >
            <!-- Handle "other" media type, often videos or interactive content -->
            <iframe
              :src="apodData.url"
              :title="apodData.title"
              frameborder="0"
              allowfullscreen
            >
            </iframe>
          </div>
          <div v-else :key="'unknown:' + apodData.url">
            <p>Unknown media type: {{ apodData.media_type }}</p>
            <p>
              <a :href="apodData.url" target="_blank" rel="noopener"
                >View content directly</a
              >
            </p>
          </div>
        </transition>
      </div>
    </div>
    <div class="contentBody">
      <header class="contentHeader">
        <p class="date">{{ formatDate(apodData.date) }}</p>
        <h2>{{ apodData.title }}</h2>
      </header>

      <div class="contentDescription">
        <p>{{ apodData.explanation }}</p>
        <p v-if="apodData.copyright" class="copyright">
          © {{ apodData.copyright }}
        </p>
      </div>
    </div>
  </main>

  <div v-if="loading || overviewLoading" class="loading">
    <div
      class="loaderShapes"
      :style="{ '--cycle': shapes.length * shapeStep + 's' }"
    >
      <svg
        v-for="(shape, i) in shapes"
        :key="i"
        class="loaderShape"
        :style="{ animationDelay: i * shapeStep + 's' }"
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 200 200"
      >
        <g :transform="shape.transform">
          <path
            :d="shape.d"
            :fill-rule="shape.fillRule"
            :clip-rule="shape.fillRule"
          />
        </g>
      </svg>
    </div>
  </div>

  <div v-if="error" class="error">
    <p>{{ error }}</p>
    <button @click="retry" class="button surface">Retry</button>
  </div>
</template>

<script>
import {
  PhArrowLeft,
  PhPlay,
  PhCaretLeft,
  PhCaretRight,
  PhPlus,
} from "@phosphor-icons/vue";

const API_KEY = import.meta.env.VITE_NASA_API_KEY || "DEMO_KEY";
const API_BASE_URL = "https://api.nasa.gov/planetary/apod";

// Decorative shapes cycled through one-by-one as the loading animation.
const LOADER_SHAPES = [
  {
    d: "M 100 -2.349 C 112.431 61.419 137.247 87.172 199.828 100 C 137.263 112.838 112.405 138.55 100 202.349 C 87.57 138.581 62.753 112.812 0.172 100 C 62.737 87.162 87.595 61.45 100 -2.349 Z",
  },
  {
    d: "M 100 3.523 C 105.014 3.561 140.336 59.524 140.664 100 C 140.664 100 196.307 94.955 196.334 100 C 196.344 105.047 140.426 140.567 100 140.644 C 100 140.644 104.993 196.035 100 196.066 C 95.004 196.099 59.407 140.734 59.536 100 C 59.536 100 4.404 105.008 4.426 100 C 4.441 94.994 59.497 59.356 100 59.248 C 100 59.248 94.983 3.497 100 3.523 Z",
  },
  {
    d: "M 105.134 6.369 C 102.875 2.079 101.748 -0.063 100 -0.062 C 98.252 -0.06 97.125 2.083 94.867 6.376 L 77.098 40.135 C 74.388 45.294 74.371 51.447 77.055 56.582 L 100 100.409 L 122.92 56.629 C 125.599 51.503 125.587 45.345 122.888 40.17 L 105.134 6.369 Z M 99.999 100.41 L 77.079 144.189 C 74.4 149.315 74.412 155.472 77.111 160.648 L 94.866 194.448 C 97.125 198.738 98.252 200.881 99.999 200.88 C 101.747 200.878 102.875 198.734 105.132 194.441 L 122.902 160.683 C 125.611 155.524 125.628 149.37 122.944 144.235 L 99.999 100.41 L 143.442 123.416 C 148.528 126.096 154.624 126.068 159.752 123.354 L 193.566 105.558 C 197.869 103.293 200.017 102.162 200.035 100.41 C 200.049 98.657 197.921 97.526 193.656 95.257 L 159.912 77.404 C 154.742 74.696 148.609 74.68 143.511 77.367 L 99.999 100.41 L 56.557 77.403 C 51.471 74.723 45.375 74.751 40.247 77.465 L 6.434 95.262 C 2.131 97.527 -0.017 98.657 -0.035 100.41 C -0.05 102.162 2.078 103.294 6.343 105.562 L 40.088 123.415 C 45.257 126.124 51.39 126.139 56.488 123.452 L 99.999 100.41 Z",
  },
  {
    d: "M 100.439 3.62 L 129.892 48.023 Q 130.331 48.685 131.069 48.392 L 179.749 29.099 Q 180.487 28.807 180.136 29.519 L 155.816 78.946 Q 155.466 79.658 156.174 80.017 L 194.861 99.641 Q 195.569 100 194.861 100.36 L 156.254 120.012 Q 155.546 120.372 155.895 121.085 L 180.012 170.37 Q 180.361 171.082 179.623 170.79 L 131.018 151.521 Q 130.28 151.228 129.844 151.892 L 100.436 196.674 Q 100 197.338 99.568 196.672 L 70.326 151.6 Q 69.894 150.934 69.157 151.226 L 20.804 170.412 Q 20.066 170.704 20.411 169.989 L 43.946 121.146 Q 44.291 120.431 43.582 120.075 L 4.272 100.356 Q 3.562 100 4.272 99.645 L 43.662 79.953 Q 44.372 79.598 44.026 78.884 L 20.287 29.899 Q 19.941 29.185 20.679 29.477 L 69.105 48.687 Q 69.843 48.979 70.278 48.316 L 99.565 3.623 Q 100 2.959 100.439 3.62 Z",
  },
  {
    d: "M 13.063 98.211 C 10.736 98.52 10.687 101.975 13.001 102.377 C 69.075 112.233 87.914 122.217 97.714 185.232 C 98.083 187.63 101.817 187.628 102.143 185.226 C 110.745 122.25 122.037 110.798 184.387 102.147 C 186.767 101.821 186.776 98.176 184.398 97.849 C 122.052 89.175 110.725 77.75 102.135 14.882 C 101.81 12.485 98.194 12.497 97.87 14.897 C 89.181 78.648 77.657 89.496 13.063 98.211 Z",
  },
  {
    d: "M 59.061 0.715 L 99.138 30.988 Q 100 31.639 100.866 30.992 L 140.719 1.226 Q 141.585 0.579 141.751 1.647 L 149.374 50.602 Q 149.54 51.67 150.611 51.812 L 201.465 58.537 Q 202.537 58.678 201.874 59.532 L 171.156 99.146 Q 170.493 100 171.154 100.855 L 201.675 140.385 Q 202.336 141.24 201.264 141.383 L 150.563 148.14 Q 149.491 148.283 149.327 149.351 L 141.783 198.434 Q 141.619 199.502 140.753 198.856 L 100.866 169.102 Q 100 168.456 99.137 169.107 L 59.028 199.367 Q 58.165 200.018 58.005 198.949 L 50.581 149.438 Q 50.42 148.369 49.35 148.222 L -1.046 141.299 Q -2.117 141.152 -1.456 140.297 L 29.024 100.855 Q 29.684 100 29.022 99.146 L -1.655 59.62 Q -2.318 58.767 -1.247 58.621 L 49.301 51.729 Q 50.371 51.583 50.534 50.515 L 58.037 1.132 Q 58.199 0.064 59.061 0.715 Z",
  },
  {
    d: "M 198.937 100 C 198.932 44.422 154.598 -0.992 100 -0.819 C 45.445 -0.912 0.966 44.365 1.063 100 C 1.068 155.578 45.402 200.992 100 200.819 C 154.555 200.912 199.034 155.636 198.937 100 Z M 114.601 85.114 C 122.676 93.394 134.98 95.149 159.65 98.658 L 169.103 100 L 159.66 101.341 C 135.006 104.854 122.699 106.612 114.593 114.877 C 106.483 123.131 104.759 135.671 101.316 160.798 L 100 191.172 L 98.684 160.796 C 95.241 135.666 93.518 123.129 85.399 114.885 C 77.324 106.605 65.02 104.85 40.35 101.341 L 30.897 100 L 40.34 98.658 C 64.993 95.145 77.301 93.387 85.407 85.122 C 93.517 76.869 95.241 64.328 98.684 39.201 L 100 7.814 L 101.315 39.203 C 104.758 64.334 106.483 76.871 114.601 85.114 Z",
  },
  {
    d: "M 119.766 78.397 L 100.345 0.199 Q 100 -1.19 99.655 0.199 L 80.254 78.418 Q 79.91 79.808 78.521 80.155 L 0.595 99.652 Q -0.794 100 0.595 100.348 L 78.5 119.865 Q 79.889 120.213 80.234 121.603 L 99.655 199.801 Q 100 201.19 100.345 199.801 L 119.746 121.582 Q 120.09 120.192 121.479 119.845 L 199.405 100.348 Q 200.794 100 199.405 99.652 L 121.5 80.135 Q 120.111 79.787 119.766 78.397 Z",
  },
  {
    d: "M 15.641 188.82 C 55.843 158.255 76.262 142.798 100 142.808 C 123.735 142.793 144.106 158.187 184.211 188.663 L 199.284 200.195 L 188.128 184.788 C 158.163 144.207 142.839 123.753 142.866 100 C 142.824 76.256 158.21 55.758 188.278 15.069 L 199.458 -0.37 L 184.36 11.181 C 144.158 41.746 123.738 57.202 100 57.192 C 76.266 57.208 55.895 41.813 15.79 11.338 L 0.716 -0.195 L 11.872 15.213 C 41.837 55.794 57.161 76.248 57.134 100 C 57.177 123.745 41.79 144.243 11.723 184.931 L 0.543 200.37 L 15.641 188.82 Z",
  },
  {
    d: "M 99.955 13.909 C 115.188 49.358 150.951 49.429 186.425 34.779 C 166.5 69.739 171.55 105.07 191.722 129.986 C 156.133 125.329 125.388 140.644 115.1 176.16 C 99.885 140.838 74.322 130.519 38.905 140.179 C 53.834 110.154 43.568 74.822 18.384 50 C 53.921 54.548 84.575 44.146 99.955 13.909 Z",
  },
  {
    d: "M 200.806 0.468 C 145.788 55.403 145.872 145.025 201.057 199.786 C 145.872 145.025 54.562 144.94 -0.805 199.532 C 54.212 144.598 54.128 54.975 -1.057 0.214 C 54.128 54.975 145.439 55.06 200.806 0.468 Z",
  },
  {
    d: "M 114.823 57.816 L 100.394 -1.142 Q 100 -2.753 99.605 -1.143 L 85.15 57.742 Q 84.755 59.353 83.2 58.777 L 47.648 45.614 Q 46.093 45.038 46.653 46.599 L 59.687 82.916 Q 60.247 84.477 58.64 84.886 L 0.948 99.59 Q -0.659 100 0.948 100.411 L 58.566 115.141 Q 60.173 115.552 59.615 117.114 L 46.651 153.398 Q 46.093 154.96 47.648 154.382 L 83.228 141.151 Q 84.783 140.572 85.177 142.183 L 99.606 201.142 Q 100 202.753 100.395 201.143 L 114.85 142.256 Q 115.245 140.646 116.8 141.222 L 152.354 154.385 Q 153.909 154.961 153.349 153.4 L 140.315 117.084 Q 139.755 115.523 141.362 115.113 L 199.052 100.41 Q 200.659 100 199.052 99.589 L 141.434 84.859 Q 139.828 84.448 140.386 82.886 L 153.349 46.601 Q 153.907 45.039 152.352 45.618 L 116.772 58.849 Q 115.217 59.427 114.823 57.816 Z",
  },
  {
    d: "M 100 -2.075 C 100 -2.075 120.082 38.888 120.102 79.621 C 120.122 90.868 111.111 100 100 100 C 88.893 100 79.888 90.872 79.892 79.615 C 79.882 38.778 100 -2.075 100 -2.075 Z M 100 201.895 C 100 201.895 79.885 161.214 79.878 120.399 C 79.896 109.124 88.893 100 100 100 C 111.111 100 120.114 109.129 120.115 120.392 C 120.079 161.104 100 201.895 100 201.895 Z M -0.51 100 C -0.51 100 39.668 79.701 79.892 79.615 C 90.992 79.593 100 88.729 100 100 C 100 111.263 90.989 120.413 79.878 120.399 C 39.715 120.283 -0.51 100 -0.51 100 Z M 200.595 100 C 200.595 100 160.333 120.299 120.115 120.392 C 109 120.388 100 111.263 100 100 C 100 88.729 108.997 79.618 120.102 79.621 C 160.38 79.685 200.595 100 200.595 100 Z",
  },
  {
    d: "M 130.039 12.921 C 137.694 20.69 142.448 30.842 143.572 41.631 C 153.724 25.245 155.942 16.698 155.942 16.698 C 165.986 24.102 172.759 35.21 174.782 47.571 C 176.522 58.388 174.482 69.416 169.102 78.802 C 186.863 71.625 193.665 66.046 193.665 66.046 C 197.438 77.991 196.36 90.962 190.747 102.117 C 185.872 111.863 177.873 119.571 168.139 123.995 C 186.65 128.681 195.365 128.165 195.365 128.165 C 191.596 140.113 183.295 150.077 172.318 155.879 C 162.695 160.926 151.706 162.403 141.231 160.15 C 153.478 175.021 160.823 179.802 160.823 179.802 C 150.769 187.199 138.266 190.285 126.057 188.402 C 115.392 186.746 105.687 181.393 98.54 173.317 C 99.824 192.706 102.978 200.968 102.978 200.968 C 90.604 200.97 78.731 195.964 69.961 187.079 C 62.306 179.311 57.552 169.157 56.429 158.369 C 46.276 174.755 44.058 183.302 44.058 183.302 C 34.014 175.898 27.242 164.79 25.219 152.429 C 23.478 141.612 25.518 130.585 30.898 121.199 C 13.137 128.376 6.335 133.954 6.335 133.954 C 2.562 122.009 3.641 109.038 9.253 97.884 C 14.128 88.137 22.127 80.429 31.861 76.005 C 13.35 71.32 4.635 71.835 4.635 71.835 C 8.404 59.887 16.705 49.923 27.683 44.122 C 37.305 39.075 48.294 37.597 58.77 39.85 C 46.522 24.979 39.177 20.199 39.177 20.199 C 49.23 12.801 61.734 9.715 73.943 11.599 C 84.607 13.254 94.313 18.608 101.46 26.683 C 100.176 7.294 97.022 -0.968 97.022 -0.968 C 109.396 -0.97 121.269 4.036 130.039 12.921 Z",
  },
];

// Seconds each shape is shown before the next; also the full cycle = step * count.
const SHAPE_STEP = 0.3;

// Number of recent days shown in the overview gallery.
const OVERVIEW_COUNT = 12;

// APOD's first published day; nothing earlier exists.
const APOD_MIN_DATE = "1995-06-16";

// Default props for every Phosphor icon, applied via provide/inject.
// Change these in one place; override per-icon by passing the prop directly
// (a prop always wins over the provided context).
const ICON_DEFAULTS = {
  size: 20,
  weight: "regular",
  color: "currentColor",
  mirrored: false,
};

export default {
  name: "App",
  components: { PhArrowLeft, PhPlay, PhCaretLeft, PhCaretRight, PhPlus },
  provide() {
    return ICON_DEFAULTS;
  },
  data() {
    // Pick the initial view from the URL so the first paint shows the right
    // loader (gallery vs. single day) without a flash.
    const hasDate = new URLSearchParams(window.location.search).has("date");
    return {
      view: hasDate ? "detail" : "overview",
      apodData: null,
      overviewData: [],
      loading: hasDate,
      overviewLoading: !hasDate,
      loadingMore: false,
      error: null,
      imagePinned: false,
      currentDate: new Date().toISOString().split("T")[0], // Today's date in YYYY-MM-DD format
      shapes: LOADER_SHAPES,
      shapeStep: SHAPE_STEP,
    };
  },
  computed: {
    isToday() {
      const today = new Date().toISOString().split("T")[0];
      return this.currentDate === today;
    },
    // More to fetch as long as the oldest loaded day is after APOD's first day.
    canLoadMore() {
      if (!this.overviewData.length) return false;
      const oldest = this.overviewData[this.overviewData.length - 1].date;
      return oldest > APOD_MIN_DATE;
    },
  },
  methods: {
    preloadImage(src) {
      return new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => {
          if (typeof img.decode === "function") {
            img.decode().then(resolve).catch(resolve);
          } else {
            resolve();
          }
        };
        img.onerror = reject;
        img.src = src;
      });
    },

    // NASA's gateway intermittently stalls and returns 503 after a long
    // connection timeout. Retry transient failures (timeouts, 503, 429) a few
    // times with exponential backoff, and cap each attempt so a stuck request
    // fails fast instead of hanging ~37s.
    async fetchWithRetry(url) {
      let response;
      const maxAttempts = 3;
      const perAttemptTimeout = 8000; // ms

      for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), perAttemptTimeout);
        try {
          response = await fetch(url, { signal: controller.signal });
        } catch (err) {
          // Aborted/network error — treat as transient and retry.
          if (attempt === maxAttempts) throw err;
          await new Promise((r) => setTimeout(r, 500 * attempt));
          continue;
        } finally {
          clearTimeout(timer);
        }

        if (response.ok) return response;

        const transient = response.status === 503 || response.status === 429;
        if (!transient || attempt === maxAttempts) {
          throw new Error(`HTTP error! status: ${response.status}`);
        }
        // Backoff: 500ms, 1000ms, ...
        await new Promise((r) => setTimeout(r, 500 * attempt));
      }

      return response;
    },

    // Thumbnail source for an overview tile: the image itself, or NASA's
    // generated thumbnail for videos (requires thumbs=true on the request).
    // Note: NASA only fills thumbnail_url for YouTube/Vimeo — self-hosted
    // .mp4 videos come back with an empty string, handled by videoFrameFor.
    thumbFor(item) {
      if (item.media_type === "image") return item.url;
      return item.thumbnail_url || null;
    },

    // True when the URL points at a directly playable media file (a
    // self-hosted clip), as opposed to a YouTube/Vimeo/interactive embed.
    isVideoFile(url) {
      return /\.(mp4|webm|ogv|ogg|mov)(?:[?#]|$)/i.test(url || "");
    },

    // Fallback poster for self-hosted video files that have no thumbnail_url:
    // point a <video> at the file with a time fragment so it shows a frame.
    videoFrameFor(item) {
      if (item.media_type === "image" || item.thumbnail_url) return null;
      return this.isVideoFile(item.url) ? `${item.url}#t=0.5` : null;
    },

    async fetchOverview() {
      this.overviewLoading = true;
      this.error = null;

      try {
        const end = new Date();
        const start = new Date();
        start.setDate(start.getDate() - (OVERVIEW_COUNT - 1));
        const startDate = start.toISOString().split("T")[0];
        const endDate = end.toISOString().split("T")[0];

        const url = `${API_BASE_URL}?api_key=${API_KEY}&start_date=${startDate}&end_date=${endDate}&thumbs=true`;
        const response = await this.fetchWithRetry(url);
        const data = await response.json();

        // The range endpoint returns oldest-first; show newest first.
        this.overviewData = Array.isArray(data) ? data.slice().reverse() : [];
      } catch (error) {
        console.error("Error fetching APOD overview:", error);
        this.error = "Failed to load the gallery. Please try again.";
      } finally {
        this.overviewLoading = false;
      }
    },

    async loadMore() {
      if (this.loadingMore || !this.canLoadMore) return;
      this.loadingMore = true;
      this.error = null;

      try {
        // Fetch the OVERVIEW_COUNT days ending the day before the oldest tile.
        const oldest = this.overviewData[this.overviewData.length - 1].date;
        const end = new Date(oldest);
        end.setDate(end.getDate() - 1);
        const start = new Date(end);
        start.setDate(start.getDate() - (OVERVIEW_COUNT - 1));

        const minDate = new Date(APOD_MIN_DATE);
        if (start < minDate) start.setTime(minDate.getTime());

        const startDate = start.toISOString().split("T")[0];
        const endDate = end.toISOString().split("T")[0];

        const url = `${API_BASE_URL}?api_key=${API_KEY}&start_date=${startDate}&end_date=${endDate}&thumbs=true`;
        const response = await this.fetchWithRetry(url);
        const data = await response.json();

        const older = Array.isArray(data) ? data.slice().reverse() : [];
        this.overviewData = this.overviewData.concat(older);
      } catch (error) {
        console.error("Error loading more APODs:", error);
        this.error = "Failed to load more. Please try again.";
      } finally {
        this.loadingMore = false;
      }
    },

    // Real, shareable URL for an overview tile so it behaves like a link
    // (middle-click / cmd-click opens a new tab, hover shows the target).
    detailHref(date) {
      return `?date=${date}`;
    },

    onItemClick(event, date) {
      // Let the browser handle modified clicks (new tab/window) natively.
      if (
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey ||
        event.button !== 0
      ) {
        return;
      }
      event.preventDefault();
      this.openDetail(date);
    },

    openDetail(date) {
      this.view = "detail";
      window.scrollTo(0, 0);
      this.fetchAPOD(date);
    },

    goToOverview() {
      this.view = "overview";
      this.apodData = null;
      this.error = null;
      window.scrollTo(0, 0);

      const url = new URL(window.location);
      url.searchParams.delete("date");
      window.history.pushState({}, "", url);

      if (!this.overviewData.length) this.fetchOverview();
    },

    retry() {
      if (this.view === "overview") {
        this.fetchOverview();
      } else {
        this.fetchAPOD(this.currentDate);
      }
    },

    async fetchAPOD(date) {
      this.loading = true;
      this.error = null;

      try {
        const url = `${API_BASE_URL}?api_key=${API_KEY}&date=${date}`;
        const response = await this.fetchWithRetry(url);
        const data = await response.json();

        // If the media is an image, preload and decode before revealing UI
        if (data && data.media_type === "image" && data.url) {
          try {
            await this.preloadImage(data.url);
          } catch (_) {
            // Ignore decode errors and proceed to show image
          }
        }

        this.apodData = data;
        this.currentDate = date;

        // Re-measure the pin position once the new media is in the DOM.
        this.imagePinned = false;
        this.$nextTick(() => this.updateImagePin());

        // Update URL to reflect current date
        this.updateURL(date);
      } catch (error) {
        console.error("Error fetching APOD:", error);
        this.error =
          "Failed to load Astronomy Picture of the Day. Please try again.";
      } finally {
        this.loading = false;
      }
    },

    updateURL(date) {
      const url = new URL(window.location);
      url.searchParams.set("date", date);
      window.history.pushState({}, "", url);
    },

    getDateFromURL() {
      const urlParams = new URLSearchParams(window.location.search);
      const dateParam = urlParams.get("date");

      if (dateParam) {
        // Validate date format and range
        const date = new Date(dateParam);
        const minDate = new Date(APOD_MIN_DATE);
        const today = new Date();

        if (date >= minDate && date <= today && !isNaN(date.getTime())) {
          return dateParam;
        }
      }

      return null;
    },

    previousDay() {
      if (this.loading) return;

      const currentDate = new Date(this.currentDate);
      currentDate.setDate(currentDate.getDate() - 1);

      // NASA APOD API starts from June 16, 1995
      const minDate = new Date(APOD_MIN_DATE);
      if (currentDate >= minDate) {
        const newDate = currentDate.toISOString().split("T")[0];
        this.fetchAPOD(newDate);
      }
    },

    nextDay() {
      if (this.loading || this.isToday) return;

      const currentDate = new Date(this.currentDate);
      currentDate.setDate(currentDate.getDate() + 1);

      const today = new Date();
      if (currentDate <= today) {
        const newDate = currentDate.toISOString().split("T")[0];
        this.fetchAPOD(newDate);
      }
    },

    formatDate(dateString) {
      const date = new Date(dateString);
      const options = {
        year: "numeric",
        month: "long",
        day: "numeric",
      };
      return date.toLocaleDateString("en-US", options);
    },

    // The image is vertically centered inside a fixed-height container, so CSS
    // sticky can't pin it to the viewport top (it'd stick to the container).
    // Instead we measure the image's natural (centered) top edge and, once it
    // reaches y=0, flip it to position:fixed so it pins to the browser edge and
    // the content body scrolls over it.
    updateImagePin() {
      const container = this.$refs.imageContainer;
      // Self-hosted videos (.apodVideo) pin the same way images do.
      const media =
        container && container.querySelector(".apodImage, .apodVideo");
      if (!media) {
        if (this.imagePinned) this.imagePinned = false;
        return;
      }
      const rect = container.getBoundingClientRect();
      const centerOffset = (rect.height - media.offsetHeight) / 2;
      // Viewport Y of the image's top edge in its natural, centered position.
      const naturalTop = rect.top + centerOffset;
      this.imagePinned = naturalTop <= 0;
    },

    onMediaScroll() {
      if (this._pinTicking) return;
      this._pinTicking = true;
      requestAnimationFrame(() => {
        this._pinTicking = false;
        this.updateImagePin();
      });
    },

    handlePopState() {
      const urlDate = this.getDateFromURL();
      if (urlDate) {
        this.view = "detail";
        if (urlDate !== this.currentDate || !this.apodData) {
          this.fetchAPOD(urlDate);
        }
      } else {
        this.view = "overview";
        this.apodData = null;
        if (!this.overviewData.length) this.fetchOverview();
      }
    },
  },

  mounted() {
    // Debug: add ?loader to the URL to freeze on the loading screen so the
    // shape animation can be watched without it being interrupted by a fetch.
    if (new URLSearchParams(window.location.search).has("loader")) {
      this.view = "detail";
      this.loading = true;
      this.overviewLoading = false;
      return;
    }

    // Listen for browser back/forward navigation
    window.addEventListener("popstate", this.handlePopState);

    // Drive the image pin-to-top behaviour (see updateImagePin).
    window.addEventListener("scroll", this.onMediaScroll, { passive: true });
    window.addEventListener("resize", this.onMediaScroll);

    // A date in the URL opens the detail view; otherwise show the gallery.
    const urlDate = this.getDateFromURL();
    if (urlDate) {
      this.view = "detail";
      this.currentDate = urlDate;
      this.overviewLoading = false;
      this.fetchAPOD(urlDate);
    } else {
      this.view = "overview";
      this.loading = false;
      this.fetchOverview();
    }
  },

  beforeUnmount() {
    window.removeEventListener("popstate", this.handlePopState);
    window.removeEventListener("scroll", this.onMediaScroll);
    window.removeEventListener("resize", this.onMediaScroll);
  },
};
</script>
