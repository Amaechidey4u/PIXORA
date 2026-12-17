const WORKER_URL = "https://pixora-api.famousgdb.workers.dev";

const searchForm = document.getElementById("search-form");
const searchInput = document.getElementById("search-input");

const galleryContainer = document.getElementById("gallery-container");
const galleryStatus = document.getElementById("gallery-status");
const galleryCount = document.getElementById("gallery-count");

const categoryButtons = document.querySelectorAll(".category-btn");
const loadMoreButton = document.getElementById("load-more");

// LIGHTBOX ELEMENTS
const lightbox = document.getElementById("lightbox");
const lightboxImage = document.getElementById("lightbox-image");
const lightboxDescription = document.getElementById("lightbox-description");
const lightboxPhotographer = document.getElementById("lightbox-photographer");
const lightboxClose = document.getElementById("lightbox-close");
const lightboxDownload = document.getElementById("lightbox-download");

let selectedPhoto = null;

const API_URL = "https://pixora-api.famousgdb.workers.dev/";

const IMAGES_PER_PAGE = 20;

let currentPage = 1;
let currentQuery = "nature";
let isLoading = false;

async function fetchPhotos(query, page = 1) {
  if (isLoading) return;

  isLoading = true;

  // Only show skeletons for a new search.
  // Preserve existing photos when loading another page.
  if (page === 1) {
    showSkeletons();
    galleryStatus.textContent = "Discovering beautiful photographs...";
  } else {
    galleryStatus.textContent = "Loading more photographs...";
  }

  loadMoreButton.disabled = true;

  try {
    const params = new URLSearchParams({
      query: query,
      page: page,
      per_page: IMAGES_PER_PAGE,
    });

    const response = await fetch(`${API_URL}?${params}`);

    // Handle different API errors
    if (response.status === 401 || response.status === 403) {
      throw new Error(
        "API authorization failed. Check your Unsplash Access Key.",
      );
    }

    if (response.status === 429) {
      throw new Error(
        "You've reached the API request limit. Please try again later.",
      );
    }

    if (!response.ok) {
      throw new Error(
        `Unable to retrieve photographs. Server error: ${response.status}`,
      );
    }

    const data = await response.json();

    if (!Array.isArray(data.results)) {
      throw new Error("Unexpected response from Unsplash.");
    }

    // Clear the skeletons or previous search results
    if (page === 1) {
      galleryContainer.innerHTML = "";
    }

    renderPhotos(data.results);

    galleryCount.textContent = `${data.total.toLocaleString()} photographs found`;

    galleryStatus.textContent = data.results.length
      ? "Discover more beautiful moments."
      : "No photographs found. Try another search.";

    loadMoreButton.hidden =
      page >= data.total_pages || data.results.length === 0;

    currentPage = page;
    currentQuery = query;
  } catch (error) {
    console.error("PIXORA Error:", error);

    if (error instanceof TypeError) {
      galleryStatus.textContent =
        "Network error. Check your internet connection and try again.";
    } else {
      galleryStatus.textContent = error.message;
    }

    // Hide Load More if the first search failed
    if (page === 1) {
      loadMoreButton.hidden = true;
    }
  } finally {
    isLoading = false;
    loadMoreButton.disabled = false;
  }
}

function showSkeletons() {
  galleryContainer.innerHTML = "";

  for (let i = 0; i < 12; i++) {
    const skeleton = document.createElement("div");

    skeleton.classList.add("skeleton-card");

    galleryContainer.appendChild(skeleton);
  }
}

function renderPhotos(photos) {
  photos.forEach((photo) => {
    const photoCard = document.createElement("article");
    photoCard.classList.add("gallery-item");

    const imageLink = document.createElement("a");

    imageLink.href = `${photo.links.html}?utm_source=PIXORA&utm_medium=referral`;
    imageLink.target = "_blank";
    imageLink.rel = "noopener noreferrer";

    const image = document.createElement("img");

    image.src = photo.urls.regular;
    image.alt = photo.alt_description || "Unsplash photograph";
    image.loading = "lazy";

    const overlay = document.createElement("div");
    overlay.classList.add("image-overlay");

    const description = document.createElement("h3");

    description.textContent =
      photo.description || photo.alt_description || "Untitled photograph";

    const photographer = document.createElement("p");

    const photographerLink = document.createElement("a");

    photographerLink.href = `${photo.user.links.html}?utm_source=PIXORA&utm_medium=referral`;

    photographerLink.target = "_blank";
    photographerLink.rel = "noopener noreferrer";

    photographerLink.textContent = `Photo by ${photo.user.name}`;

    photographer.appendChild(photographerLink);

    overlay.appendChild(description);
    overlay.appendChild(photographer);

    imageLink.appendChild(image);

    imageLink.addEventListener("click", function (event) {
      event.preventDefault();
      openLightbox(photo);
    });

    photoCard.appendChild(imageLink);
    photoCard.appendChild(overlay);

    photoCard.addEventListener("click", function (event) {
      // Don't open the lightbox when the photographer link is clicked
      if (event.target.closest(".image-overlay a")) {
        return;
      }

      event.preventDefault();

      console.log("Photo clicked:", photo);

      openLightbox(photo);
    });

    galleryContainer.appendChild(photoCard);
  });
}

function openLightbox(photo) {
  selectedPhoto = photo;
  lightbox.classList.add("active");

  lightboxImage.src = photo.urls.regular;

  lightboxImage.alt = photo.alt_description || "Unsplash photograph";

  lightboxDescription.textContent =
    photo.description || photo.alt_description || "Untitled photograph";

  lightboxPhotographer.innerHTML = `
        Photo by
        <a href="${photo.user.links.html}?utm_source=PIXORA&utm_medium=referral"
           target="_blank"
           rel="noopener noreferrer">
            ${photo.user.name}
        </a>
    `;
}

async function downloadPhoto() {
  if (!selectedPhoto) return;

  lightboxDownload.disabled = true;
  lightboxDownload.textContent = "Preparing download...";

  try {
    // 1. Prepare Unsplash's download tracking URL
    const trackingURL = new URL(
      `https://api.unsplash.com/photos/${selectedPhoto.id}/download`,
    );

    const trackingResponse = await fetch(
      `${WORKER_URL}/?endpoint=${encodeURIComponent(`photos/${selectedPhoto.id}/download`)}`,
    );

    if (!trackingResponse.ok) {
      throw new Error("Download tracking failed.");
    }

    // 3. Fetch the full-resolution photograph
    const imageResponse = await fetch(selectedPhoto.urls.full);

    if (!imageResponse.ok) {
      throw new Error("Unable to retrieve photograph.");
    }

    const imageBlob = await imageResponse.blob();

    // 4. Create a temporary download link
    const imageURL = URL.createObjectURL(imageBlob);

    const downloadLink = document.createElement("a");

    downloadLink.href = imageURL;
    downloadLink.download = `pixora-${selectedPhoto.id}.jpg`;

    document.body.appendChild(downloadLink);

    downloadLink.click();

    downloadLink.remove();

    URL.revokeObjectURL(imageURL);
  } catch (error) {
    console.error("Download error:", error);
    alert("Unable to download this photograph. Please try again.");
  } finally {
    lightboxDownload.disabled = false;
    lightboxDownload.textContent = "Download Photograph";
  }
}

// CLOSE LIGHTBOX
lightboxClose.addEventListener("click", function () {
  lightbox.classList.remove("active");
});

// CLOSE WHEN CLICKING OUTSIDE THE CONTENT
lightbox.addEventListener("click", function (event) {
  if (event.target === lightbox) {
    lightbox.classList.remove("active");
  }
});

// CLOSE WITH ESCAPE KEY
document.addEventListener("keydown", function (event) {
  if (event.key === "Escape") {
    lightbox.classList.remove("active");
  }
});

searchForm.addEventListener("submit", function (event) {
  event.preventDefault();

  const searchTerm = searchInput.value.trim();

  if (!searchTerm) return;

  fetchPhotos(searchTerm, 1);
});

// ==============================
// 6. CATEGORY FUNCTIONALITY
// ==============================

categoryButtons.forEach((button) => {
  button.addEventListener("click", function () {
    categoryButtons.forEach((btn) => {
      btn.classList.remove("active");
    });

    this.classList.add("active");

    const category = this.dataset.category;

    searchInput.value = "";

    if (category === "All") {
      fetchPhotos("editorial photography", 1);
    } else {
      fetchPhotos(category, 1);
    }
  });
});

// ==============================
// 7. LOAD MORE PHOTOS
// ==============================

loadMoreButton.addEventListener("click", function () {
  fetchPhotos(currentQuery, currentPage + 1);
});

// ==============================
// 8. INITIAL PAGE LOAD
// ==============================

fetchPhotos("editorial photography");

lightboxDownload.addEventListener("click", downloadPhoto);
