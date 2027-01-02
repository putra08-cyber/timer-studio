/* TIMER STUDIO — 500 original Daily Inspiration entries.
 * Each entry is assembled from 25 original principles and 20 complementary reflections.
 * The source language alternates; both display translations are provided.
 */
(()=>{
const principles=[
["Langkah kecil tetap membawa kita menuju tujuan","Small steps still move us toward our goals"],
["Keberanian tumbuh saat kita bersedia mencoba","Courage grows when we are willing to try"],
["Kemajuan dimulai dari keputusan untuk bertindak","Progress begins with the decision to act"],
["Belajar membuka pintu menuju kemungkinan baru","Learning opens doors to new possibilities"],
["Ketekunan mengubah usaha menjadi pencapaian","Persistence turns effort into achievement"],
["Pikiran terbuka memberi ruang bagi gagasan baru","An open mind makes room for new ideas"],
["Kesabaran menguatkan kita dalam proses panjang","Patience strengthens us through a long process"],
["Kebaikan sederhana dapat mengubah suasana","Simple kindness can change the atmosphere"],
["Disiplin menjaga tujuan tetap berada dalam jangkauan","Discipline keeps our goals within reach"],
["Rasa ingin tahu menyalakan semangat penemuan","Curiosity sparks the spirit of discovery"],
["Kejujuran membangun kepercayaan yang kokoh","Honesty builds lasting trust"],
["Kreativitas tumbuh ketika kita berani berpikir berbeda","Creativity grows when we dare to think differently"],
["Pengalaman memberi pelajaran yang tak selalu tertulis","Experience offers lessons that are not always written"],
["Kerja sama membuat kemampuan menjadi kekuatan bersama","Collaboration turns individual abilities into shared strength"],
["Rasa syukur membantu kita melihat hal yang berharga","Gratitude helps us recognize what matters"],
["Tujuan yang jelas memberi arah pada usaha","A clear purpose gives direction to our efforts"],
["Kegagalan dapat menjadi bahan untuk bertumbuh","Failure can become material for growth"],
["Kerendahan hati menjaga hati tetap siap belajar","Humility keeps the heart ready to learn"],
["Waktu adalah kesempatan untuk menciptakan perubahan","Time is an opportunity to create change"],
["Kepedulian membuat keberhasilan lebih bermakna","Compassion makes achievement more meaningful"],
["Persiapan mengubah kesempatan menjadi kemungkinan nyata","Preparation turns opportunity into real possibility"],
["Konsistensi memberi kekuatan pada kebiasaan baik","Consistency gives strength to good habits"],
["Harapan membantu kita melihat jalan ke depan","Hope helps us see the way forward"],
["Tanggung jawab menjadikan kepercayaan layak diberikan","Responsibility makes trust well deserved"],
["Semangat berkarya memberi arti pada setiap hari","The spirit of creation gives meaning to each day"]
];
const reflections=[
["mulailah dari hal yang dapat dilakukan sekarang","begin with what can be done now"],
["hargai proses yang sedang kamu jalani","value the process you are going through"],
["tetaplah rendah hati saat hasil mulai terlihat","stay humble when results begin to show"],
["berikan ruang bagi diri untuk terus berkembang","make room for yourself to keep growing"],
["jangan biarkan keraguan menghentikan langkahmu","do not let doubt stop your progress"],
["dengarkan dengan saksama sebelum mengambil keputusan","listen carefully before making a decision"],
["pilih tindakan yang sejalan dengan nilai terbaikmu","choose actions that reflect your best values"],
["temukan pelajaran bahkan dalam hari yang sulit","find lessons even in difficult days"],
["rayakan kemajuan sekecil apa pun","celebrate even the smallest progress"],
["gunakan pengetahuan untuk memberi manfaat","use knowledge to make a positive difference"],
["rawat semangat meski perjalanan terasa lambat","nurture your spirit even when the journey feels slow"],
["jadikan tantangan sebagai kesempatan untuk berlatih","turn challenges into opportunities to practice"],
["berani memperbaiki diri tanpa menyalahkan keadaan","have the courage to improve without blaming circumstances"],
["berikan perhatian penuh pada hal yang penting","give your full attention to what matters"],
["bangun kebiasaan baik melalui pilihan sederhana","build good habits through simple choices"],
["teruslah bertanya dan jangan berhenti mencari","keep asking questions and never stop exploring"],
["bagikan kebaikan tanpa menunggu balasan","share kindness without expecting anything in return"],
["jaga tujuan tetap hidup melalui tindakan nyata","keep your purpose alive through meaningful action"],
["percaya bahwa kemampuan dapat terus diasah","believe that abilities can always be developed"],
["akhiri hari dengan rasa syukur dan niat baru","end the day with gratitude and renewed intention"]
];
const quotes=[];
for(let i=0;i<principles.length;i++)for(let j=0;j<reflections.length;j++){
 const id=principles[i][0]+", "+reflections[j][0]+".";
 const en=principles[i][1]+", "+reflections[j][1]+".";
 const original=(i*20+j)%2===0?id:en;
 quotes.push(Object.freeze({id:quotes.length+1,original,idText:id,enText:en}));
}
window.TIMER_STUDIO_INSPIRATIONS=Object.freeze(quotes);
})();