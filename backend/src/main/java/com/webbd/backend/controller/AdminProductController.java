package com.webbd.backend.controller;

import java.math.BigDecimal;
import java.text.Normalizer;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.webbd.backend.entity.Brand;
import com.webbd.backend.entity.Category;
import com.webbd.backend.entity.Product;
import com.webbd.backend.entity.ProductImage;
import com.webbd.backend.entity.ProductVariant;
import com.webbd.backend.repository.BrandRepository;
import com.webbd.backend.repository.CategoryRepository;
import com.webbd.backend.repository.ProductImageRepository;
import com.webbd.backend.repository.ProductRepository;
import com.webbd.backend.repository.ProductVariantRepository;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.RequiredArgsConstructor;
import lombok.Setter;

@RestController
@RequestMapping("/api/v1/admin/products")
@RequiredArgsConstructor
@PreAuthorize("hasRole('ADMIN')")
public class AdminProductController {

    private final ProductRepository productRepository;
    private final BrandRepository brandRepository;
    private final CategoryRepository categoryRepository;
    private final ProductVariantRepository variantRepository;
    private final ProductImageRepository imageRepository;

    @Getter @Setter @NoArgsConstructor @AllArgsConstructor
    public static class VariantDTO {
        private Long id;
        private String sku;
        private String color;
        private String size;
        private String groundType;
        private BigDecimal price;
        private Integer stockQuantity;
    }

    @Getter @Setter @NoArgsConstructor @AllArgsConstructor
    public static class ProductDetailDTO {
        private Long id;
        private String name;
        private Long brandId;
        private Long categoryId;
        private BigDecimal basePrice;
        private Integer discountPercent;
        private String thumbnailUrl;
        private List<VariantDTO> variants;
    }

    private String toSlug(String input) {
        String normalized = Normalizer.normalize(input, Normalizer.Form.NFD)
                .replaceAll("\\p{InCombiningDiacriticalMarks}+", "")
                .replace('đ', 'd').replace('Đ', 'D')
                .toLowerCase()
                .replaceAll("[^a-z0-9]+", "-")
                .replaceAll("(^-|-$)", "");
        return normalized + "-" + (System.currentTimeMillis() % 100000);
    }

    @PostMapping
    @Transactional
    public ResponseEntity<?> createProduct(@RequestBody ProductDetailDTO req) {
        Brand brand = brandRepository.findById(req.getBrandId())
                .orElseThrow(() -> new RuntimeException("Không tìm thấy thương hiệu"));
        Category category = categoryRepository.findById(req.getCategoryId())
                .orElseThrow(() -> new RuntimeException("Không tìm thấy danh mục"));

        Product p = new Product();
        p.setName(req.getName());
        p.setSlug(toSlug(req.getName()));
        p.setBrand(brand);
        p.setCategory(category);
        p.setBasePrice(req.getBasePrice() != null ? req.getBasePrice() : BigDecimal.ZERO);
        Integer discountPercent = req.getDiscountPercent();
        p.setDiscountPercent(discountPercent != null ? discountPercent.intValue() : 0);
        p.setIsActive(true);
        p.setCreatedAt(LocalDateTime.now());
        p = productRepository.save(p);

        if (req.getThumbnailUrl() != null && !req.getThumbnailUrl().isBlank()) {
            ProductImage img = new ProductImage();
            img.setProduct(p);
            img.setImageUrl(req.getThumbnailUrl());
            img.setIsThumbnail(true);
            imageRepository.save(img);
        }

        if (req.getVariants() != null && !req.getVariants().isEmpty()) {
            int idx = 1;
            for (VariantDTO vDto : req.getVariants()) {
                if (vDto.getSize() == null || vDto.getSize().isBlank()) continue;
                ProductVariant v = new ProductVariant();
                v.setProduct(p);
                v.setSku("SP" + p.getId() + "-" + vDto.getSize().replaceAll("\\s+", "") + "-" + idx++);
                v.setSize(vDto.getSize().trim());
                v.setColor(vDto.getColor() != null && !vDto.getColor().isBlank() ? vDto.getColor() : "Tiêu chuẩn");
                v.setGroundType(vDto.getGroundType() != null && !vDto.getGroundType().isBlank() ? vDto.getGroundType() : "TF");
                v.setPrice(p.getBasePrice());
                v.setStockQuantity(vDto.getStockQuantity() != null && vDto.getStockQuantity() >= 0 ? vDto.getStockQuantity() : 0);
                variantRepository.save(v);
            }
        }

        return ResponseEntity.ok(Map.of("message", "Thêm sản phẩm thành công", "id", p.getId()));
    }

    @GetMapping("/{id}")
    public ResponseEntity<ProductDetailDTO> getProductDetail(@PathVariable Long id) {
        Product p = productRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy sản phẩm"));

        String thumb = p.getImages().stream()
                .filter(img -> Boolean.TRUE.equals(img.getIsThumbnail()))
                .map(ProductImage::getImageUrl)
                .findFirst()
                .orElseGet(() -> p.getImages().isEmpty() ? "" : p.getImages().get(0).getImageUrl());

        List<VariantDTO> variants = new ArrayList<>();
        for (ProductVariant v : p.getVariants()) {
            variants.add(new VariantDTO(
                    v.getId(),
                    v.getSku(),
                    v.getColor(),
                    v.getSize(),
                    v.getGroundType(),
                    v.getPrice(),
                    v.getStockQuantity()
            ));
        }

        return ResponseEntity.ok(new ProductDetailDTO(
                p.getId(),
                p.getName(),
                p.getBrand().getId(),
                p.getCategory().getId(),
                p.getBasePrice(),
                p.getDiscountPercent() != null ? p.getDiscountPercent() : 0,
                thumb,
                variants
        ));
    }

    @PutMapping("/{id}")
    @Transactional
    public ResponseEntity<?> updateProduct(@PathVariable Long id, @RequestBody ProductDetailDTO req) {
        Product p = productRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy sản phẩm"));

        Brand brand = brandRepository.findById(req.getBrandId())
                .orElseThrow(() -> new RuntimeException("Không tìm thấy hãng"));
        Category category = categoryRepository.findById(req.getCategoryId())
                .orElseThrow(() -> new RuntimeException("Không tìm thấy danh mục"));

        p.setName(req.getName());
        p.setBrand(brand);
        p.setCategory(category);
        p.setBasePrice(req.getBasePrice());
        p.setDiscountPercent(req.getDiscountPercent() != null ? req.getDiscountPercent() : 0);
        productRepository.save(p);

        if (req.getThumbnailUrl() != null) {
            if (p.getImages().isEmpty()) {
                ProductImage img = new ProductImage();
                img.setProduct(p);
                img.setImageUrl(req.getThumbnailUrl());
                img.setIsThumbnail(true);
                imageRepository.save(img);
            } else {
                ProductImage img = p.getImages().get(0);
                img.setImageUrl(req.getThumbnailUrl());
                imageRepository.save(img);
            }
        }

        Set<Long> keepIds = new HashSet<>();
        if (req.getVariants() != null) {
            for (VariantDTO vDto : req.getVariants()) {
                if (vDto.getId() != null) {
                    keepIds.add(vDto.getId());
                }
            }
        }

        for (ProductVariant existing : new ArrayList<>(p.getVariants())) {
            if (!keepIds.contains(existing.getId())) {
                variantRepository.delete(existing);
            }
        }

        if (req.getVariants() != null) {
            int idx = 1;
            for (VariantDTO vDto : req.getVariants()) {
                ProductVariant v;
                if (vDto.getId() != null) {
                    v = variantRepository.findById(vDto.getId()).orElse(new ProductVariant());
                } else {
                    v = new ProductVariant();
                    v.setProduct(p);
                    v.setSku("SP" + p.getId() + "-" + vDto.getSize().replaceAll("\\s+", "") + "-" + (System.currentTimeMillis() % 10000) + idx++);
                }
                v.setProduct(p);
                v.setSize(vDto.getSize());
                v.setColor(vDto.getColor() != null && !vDto.getColor().isBlank() ? vDto.getColor() : "Tiêu chuẩn");
                v.setGroundType(vDto.getGroundType() != null && !vDto.getGroundType().isBlank() ? vDto.getGroundType() : "TF");
                v.setPrice(req.getBasePrice());
                v.setStockQuantity(vDto.getStockQuantity() != null && vDto.getStockQuantity() >= 0 ? vDto.getStockQuantity() : 0);
                variantRepository.save(v);
            }
        }

        return ResponseEntity.ok(Map.of("message", "Cập nhật sản phẩm thành công"));
    }

    @DeleteMapping("/{id}")
    @Transactional
    public ResponseEntity<?> deleteProduct(@PathVariable Long id) {
        Product p = productRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy sản phẩm"));
        p.setIsActive(false);
        productRepository.save(p);
        return ResponseEntity.ok(Map.of("message", "Đã ẩn sản phẩm"));
    }
}
