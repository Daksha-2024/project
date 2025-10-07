// import { Pipe, PipeTransform } from '@angular/core';

// @Pipe({
//   name: 'attachmentIcon'
// })
// export class AttachmentIconPipe implements PipeTransform {

//   transform(file: any): string {
//     if (!file) return 'attach_file';

//     const type = file.file_type?.toLowerCase() || '';
//     const name = file.file_name?.toLowerCase() || '';

//     if (type.includes('pdf') || name.endsWith('.pdf')) return 'picture_as_pdf';
//     if (type.includes('word') || name.endsWith('.doc') || name.endsWith('.docx')) return 'description';
//     if (type.includes('excel') || name.endsWith('.xls') || name.endsWith('.xlsx')) return 'grid_on';
//     if (type.includes('image') || name.match(/\.(jpg|jpeg|png|gif)$/)) return 'image';
//     if (type.includes('zip') || name.endsWith('.zip')) return 'archive';

//     return 'attach_file'; // default
//   }

// }
import { Pipe, PipeTransform } from '@angular/core';

@Pipe({
  name: 'attachmentIcon'
})
export class AttachmentIconPipe implements PipeTransform {

  transform(file: any): { icon: string, color: string } {
    if (!file) return { icon: 'attach_file', color: 'gray' };

    const type = file.file_type?.toLowerCase() || '';
    const name = file.file_name?.toLowerCase() || '';

    if (type.includes('pdf') || name.endsWith('.pdf')) return { icon: 'picture_as_pdf', color: 'red' };
    if (type.includes('word') || name.endsWith('.doc') || name.endsWith('.docx')) return { icon: 'description', color: 'blue' };
    if (type.includes('excel') || name.endsWith('.xls') || name.endsWith('.xlsx')) return { icon: 'grid_on', color: 'green' };
    if (type.includes('image') || name.match(/\.(jpg|jpeg|png|gif)$/)) return { icon: 'image', color: 'orange' };
    if (type.includes('zip') || name.endsWith('.zip')) return { icon: 'archive', color: 'purple' };

    return { icon: 'attach_file', color: 'gray' };
  }

}
