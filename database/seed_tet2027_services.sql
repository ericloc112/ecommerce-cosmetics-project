-- Data-only, repeatable seed for the two Tet 2027 services. No schema changes.
DO $$
DECLARE
  v_lunch_category_id categories.id%TYPE;
  v_buffet_category_id categories.id%TYPE;
  v_service_id services.id%TYPE;
  v_product_id products.id%TYPE;
  v_menu record;
BEGIN
  SELECT id INTO v_lunch_category_id
  FROM categories
  WHERE slug = 'lunch-box'
  ORDER BY id
  LIMIT 1;

  IF v_lunch_category_id IS NULL THEN
    SELECT category_id INTO v_lunch_category_id
    FROM services
    WHERE name = 'Hộp quà Tết doanh nghiệp'
    ORDER BY id
    LIMIT 1;
  END IF;

  SELECT id INTO v_buffet_category_id
  FROM categories
  WHERE slug = 'buffet'
  ORDER BY id
  LIMIT 1;

  IF v_buffet_category_id IS NULL THEN
    SELECT category_id INTO v_buffet_category_id
    FROM services
    WHERE name = 'Buffet tất niên'
    ORDER BY id
    LIMIT 1;
  END IF;

  IF v_lunch_category_id IS NULL OR v_buffet_category_id IS NULL THEN
    RAISE EXCEPTION 'Không tìm thấy danh mục lunch-box/buffet hiện có; chưa thêm dịch vụ Tết 2027.';
  END IF;

  SELECT id INTO v_service_id
  FROM services
  WHERE name = 'Bento Lộc Xuân Văn Phòng'
  ORDER BY id
  LIMIT 1;

  IF v_service_id IS NULL THEN
    INSERT INTO services (
      category_id, name, description, image_url, price_per_guest,
      min_guests, unit, lead_time_hours, tag
    ) VALUES (
      v_lunch_category_id,
      'Bento Lộc Xuân Văn Phòng',
      'Hộp cơm đầu năm chia phần riêng cho từng khách, gồm cơm thơm, món mặn, rau củ, món Tết và trái cây; phù hợp buổi họp khai xuân tại văn phòng.',
      'images/lunch-box.jpg',
      129000,
      10,
      'khách',
      24,
      'TẾT 2027'
    )
    RETURNING id INTO v_service_id;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM service_packages
    WHERE service_id = v_service_id AND package_name = 'Basic'
  ) THEN
    INSERT INTO service_packages (service_id, package_name, price, included_setup, description)
    VALUES (v_service_id, 'Basic', 129000, true,
      'Cơm gạo thơm, gà nướng mật ong, rau củ, dưa món và trái cây.');
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM service_packages
    WHERE service_id = v_service_id AND package_name = 'Premium'
  ) THEN
    INSERT INTO service_packages (service_id, package_name, price, included_setup, description)
    VALUES (v_service_id, 'Premium', 169000, true,
      'Thêm món cuốn khai vị và canh nóng theo mùa.');
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM service_packages
    WHERE service_id = v_service_id AND package_name = 'Luxury'
  ) THEN
    INSERT INTO service_packages (service_id, package_name, price, included_setup, description)
    VALUES (v_service_id, 'Luxury', 219000, true,
      'Thêm món cá, món cuốn cao cấp và trái cây tuyển chọn.');
  END IF;

  FOR v_menu IN
    SELECT * FROM (VALUES
      ('TET27-BENTO-RICE', 'Cơm gạo thơm', 'Cơm gạo thơm dùng kèm món mặn trong Bento Lộc Xuân.', 1),
      ('TET27-BENTO-CHICKEN', 'Gà nướng mật ong', 'Món mặn trong Bento Lộc Xuân.', 2),
      ('TET27-BENTO-VEGETABLES', 'Rau củ theo mùa', 'Rau củ ăn kèm trong Bento Lộc Xuân.', 3),
      ('TET27-BENTO-PICKLES', 'Dưa món', 'Món Tết ăn kèm trong Bento Lộc Xuân.', 4),
      ('TET27-BENTO-FRUIT', 'Trái cây tráng miệng', 'Tráng miệng trong Bento Lộc Xuân.', 5)
    ) AS menu(product_code, name, description, display_order)
  LOOP
    IF NOT EXISTS (
      SELECT 1 FROM products WHERE product_code = v_menu.product_code
    ) THEN
      INSERT INTO products (
        product_code, name, description, price, stock_quantity,
        category, image_url, is_active
      ) VALUES (
        v_menu.product_code, v_menu.name, v_menu.description, 0, 0,
        'Món trong gói tiệc', NULL, false
      );
    END IF;

    SELECT id INTO v_product_id
    FROM products
    WHERE product_code = v_menu.product_code AND name = v_menu.name
    LIMIT 1;
    IF v_product_id IS NULL THEN
      RAISE EXCEPTION 'Mã món % đang được dùng cho một tên khác.', v_menu.product_code;
    END IF;

    INSERT INTO service_products (service_id, product_id, display_order, note)
    SELECT v_service_id, v_product_id, v_menu.display_order, NULL
    WHERE NOT EXISTS (
      SELECT 1 FROM service_products
      WHERE service_id = v_service_id AND product_id = v_product_id
    );
  END LOOP;

  SELECT id INTO v_service_id
  FROM services
  WHERE name = 'Lẩu Tết Sum Vầy'
  ORDER BY id
  LIMIT 1;

  IF v_service_id IS NULL THEN
    INSERT INTO services (
      category_id, name, description, image_url, price_per_guest,
      min_guests, unit, lead_time_hours, tag
    ) VALUES (
      v_buffet_category_id,
      'Lẩu Tết Sum Vầy',
      'Tiệc lẩu tại bàn với nước dùng nấu mới, thịt và rau theo mùa; tạo trải nghiệm quây quần cho gia đình hoặc nhóm đồng nghiệp đầu xuân.',
      'images/tet-hotpot.svg',
      289000,
      10,
      'khách',
      48,
      'TẾT 2027'
    )
    RETURNING id INTO v_service_id;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM service_packages
    WHERE service_id = v_service_id AND package_name = 'Basic'
  ) THEN
    INSERT INTO service_packages (service_id, package_name, price, included_setup, description)
    VALUES (v_service_id, 'Basic', 289000, true,
      'Nước lẩu gà nấm, thịt bò, rau xanh, nấm và mì/bún.');
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM service_packages
    WHERE service_id = v_service_id AND package_name = 'Premium'
  ) THEN
    INSERT INTO service_packages (service_id, package_name, price, included_setup, description)
    VALUES (v_service_id, 'Premium', 369000, true,
      'Thêm hải sản chọn lọc, món khai vị và tráng miệng.');
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM service_packages
    WHERE service_id = v_service_id AND package_name = 'Luxury'
  ) THEN
    INSERT INTO service_packages (service_id, package_name, price, included_setup, description)
    VALUES (v_service_id, 'Luxury', 469000, true,
      'Thêm hải sản cao cấp, bò tuyển chọn và phục vụ tại bàn.');
  END IF;

  FOR v_menu IN
    SELECT * FROM (VALUES
      ('TET27-HOTPOT-BROTH', 'Nước lẩu gà nấm', 'Nước dùng trong gói Lẩu Tết Sum Vầy.', 1),
      ('TET27-HOTPOT-BEEF-SEAFOOD', 'Thịt bò và hải sản', 'Thành phần nhúng lẩu trong gói Lẩu Tết Sum Vầy.', 2),
      ('TET27-HOTPOT-VEGETABLES', 'Nấm, rau xanh và đậu hũ', 'Rau và món ăn kèm trong gói Lẩu Tết Sum Vầy.', 3),
      ('TET27-HOTPOT-NOODLES', 'Mì và bún tươi', 'Món ăn kèm trong gói Lẩu Tết Sum Vầy.', 4),
      ('TET27-HOTPOT-FRUIT', 'Trái cây tráng miệng', 'Tráng miệng trong gói Lẩu Tết Sum Vầy.', 5)
    ) AS menu(product_code, name, description, display_order)
  LOOP
    IF NOT EXISTS (
      SELECT 1 FROM products WHERE product_code = v_menu.product_code
    ) THEN
      INSERT INTO products (
        product_code, name, description, price, stock_quantity,
        category, image_url, is_active
      ) VALUES (
        v_menu.product_code, v_menu.name, v_menu.description, 0, 0,
        'Món trong gói tiệc', NULL, false
      );
    END IF;

    SELECT id INTO v_product_id
    FROM products
    WHERE product_code = v_menu.product_code AND name = v_menu.name
    LIMIT 1;
    IF v_product_id IS NULL THEN
      RAISE EXCEPTION 'Mã món % đang được dùng cho một tên khác.', v_menu.product_code;
    END IF;

    INSERT INTO service_products (service_id, product_id, display_order, note)
    SELECT v_service_id, v_product_id, v_menu.display_order, NULL
    WHERE NOT EXISTS (
      SELECT 1 FROM service_products
      WHERE service_id = v_service_id AND product_id = v_product_id
    );
  END LOOP;
END;
$$;
