export const IMAGE_MAPPING: Record<string, any> = {
    // Maladies
    'brochite.webp': require('@/assets/images/maladies_photos/brochite.webp'),
    'coccidiose.webp': require('@/assets/images/maladies_photos/coccidiose.webp'),
    'colibacilloses.webp': require('@/assets/images/maladies_photos/colibacilloses.webp'),
    'gumboro.webp': require('@/assets/images/maladies_photos/gumboro.webp'),
    'influenza_aviaire.webp': require('@/assets/images/maladies_photos/influenza_aviaire.webp'),
    'marek.webp': require('@/assets/images/maladies_photos/marek.webp'),
    'new_castle.webp': require('@/assets/images/maladies_photos/new_castle.webp'),
    'variole.jpg': require('@/assets/images/maladies_photos/variole.jpg'),
    'coriza.jpg': require('@/assets/images/maladies_photos/coriza.jpg'),
    'salmonellose.jpg': require('@/assets/images/maladies_photos/salmonellose.jpg'),
    'pou_rouge.jpg': require('@/assets/images/maladies_photos/pou_rouge.jpg'),
    'laryngotracheite.jpg': require('@/assets/images/maladies_photos/laryngotracheite.jpg'),

    // Médicaments
    'hepaturyl.jpg': require('@/assets/images/medicaments_photos/hepaturyl.jpg'),
    'oxytetracycline.jpg': require('@/assets/images/medicaments_photos/oxytetracycline.jpg'),
    'virunet.jpg': require('@/assets/images/medicaments_photos/virunet.jpg'),
    'amintotal.jpg': require('@/assets/images/medicaments_photos/amintotal.jpg'),
    'amprolium.jpg': require('@/assets/images/medicaments_photos/amprolium.jpg'),
    'anticox.jpg': require('@/assets/images/medicaments_photos/anticox.jpg'),
    'tretracolivit.jpg': require('@/assets/images/medicaments_photos/tretracolivit.jpg'),
};

export const getImageSource = (imageSource: string | null | undefined) => {
    if (!imageSource) return null;

    if (imageSource.startsWith('http') || imageSource.startsWith('file:') || imageSource.startsWith('data:')) {
        return { uri: imageSource };
    }

    return IMAGE_MAPPING[imageSource] || null;
};
