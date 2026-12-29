insert into public.categories (name, slug, description, is_active, sort_order)
values
  ('Home & Living', 'home-living', 'Useful pieces for comfortable, organised and welcoming spaces.', true, 10),
  ('Electronics & Tech', 'electronics-tech', 'Everyday technology, accessories and practical gadgets.', true, 20),
  ('Fashion & Accessories', 'fashion-accessories', 'Wearable essentials and accessories for everyday style.', true, 30),
  ('Beauty & Personal Care', 'beauty-personal-care', 'Personal care, grooming and beauty essentials.', true, 40),
  ('Health & Wellness', 'health-wellness', 'Everyday wellbeing and wellness-related essentials.', true, 50),
  ('Sports & Outdoors', 'sports-outdoors', 'Gear and accessories for movement, fitness and outdoor activities.', true, 60),
  ('Office & Stationery', 'office-stationery', 'Practical supplies and accessories for study and work.', true, 70),
  ('Kids & Family', 'kids-family', 'Useful products for children and family life.', true, 80)
on conflict (slug) do update
set is_active = true,
    sort_order = excluded.sort_order,
    updated_at = now();
